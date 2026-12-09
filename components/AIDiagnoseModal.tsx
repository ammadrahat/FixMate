import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { diagnoseFault } from '@/lib/aiDiagnose';
import { AIDiagnosisResult } from '@/types';
import { Spacing, BorderRadius } from '@/constants/Theme';

interface AIDiagnoseModalProps {
  visible: boolean;
  onClose: () => void;
  city?: string;
  onBookDiagnosis: (result: AIDiagnosisResult, description: string, photoUri?: string | null) => void;
}

export function AIDiagnoseModal({ visible, onClose, city, onBookDiagnosis }: AIDiagnoseModalProps) {
  const { colors, isDark } = useTheme();
  const [description, setDescription] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AIDiagnosisResult | null>(null);

  const pickPhoto = async (useCamera: boolean) => {
    try {
      const perm = useCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!perm.granted) {
        Alert.alert('Permission Needed', 'Please allow camera or photo access to snap the fault.');
        return;
      }

      const pickerRes = useCamera
        ? await ImagePicker.launchCameraAsync({ quality: 0.5, base64: true })
        : await ImagePicker.launchImageLibraryAsync({ quality: 0.5, base64: true });

      if (!pickerRes.canceled && pickerRes.assets?.[0]) {
        setPhotoUri(pickerRes.assets[0].uri);
        setPhotoBase64(pickerRes.assets[0].base64 || null);
      }
    } catch {
      Alert.alert('Error', 'Could not capture photo.');
    }
  };

  const handleAnalyze = async () => {
    if (!description.trim() && !photoBase64) {
      Alert.alert('Add Details', 'Describe the issue or attach a photo for AI price estimation.');
      return;
    }
    setLoading(true);
    try {
      const diagnosis = await diagnoseFault({
        description: description.trim(),
        imageBase64: photoBase64,
        city,
      });
      setResult(diagnosis);
    } finally {
      setLoading(false);
    }
  };

  const handleBook = () => {
    if (!result) return;
    onBookDiagnosis(result, description.trim(), photoUri);
    setResult(null);
    setDescription('');
    setPhotoUri(null);
    setPhotoBase64(null);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <View style={styles.titleRow}>
            <Ionicons name="sparkles" size={20} color={colors.primary} />
            <Text style={[styles.title, { color: colors.text }]}>AI Snap & Fair-Price Estimator</Text>
          </View>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Snap a photo or describe the fault (English or Roman Urdu). FixMate estimates the trade,
            likely faulty part, and fair Rawalpindi/Islamabad PKR rate before you book.
          </Text>

          <View style={styles.photoActions}>
            <TouchableOpacity
              onPress={() => pickPhoto(true)}
              style={[styles.photoBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Ionicons name="camera" size={20} color={colors.primary} />
              <Text style={[styles.photoBtnText, { color: colors.text }]}>Snap Photo</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => pickPhoto(false)}
              style={[styles.photoBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Ionicons name="images" size={20} color={colors.accent} />
              <Text style={[styles.photoBtnText, { color: colors.text }]}>Upload Photo</Text>
            </TouchableOpacity>
          </View>

          {photoUri && (
            <View style={styles.previewBox}>
              <Image source={{ uri: photoUri }} style={styles.previewImg} />
              <TouchableOpacity
                onPress={() => {
                  setPhotoUri(null);
                  setPhotoBase64(null);
                }}
                style={styles.removeImgBtn}
              >
                <Ionicons name="close-circle" size={24} color="#EF4444" />
              </TouchableOpacity>
            </View>
          )}

          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="e.g., AC indoor unit leaking water & not cooling / bathroom angle valve leaking..."
            placeholderTextColor={colors.textMuted}
            multiline
            numberOfLines={3}
            style={[
              styles.textArea,
              { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text },
            ]}
          />

          <TouchableOpacity
            onPress={handleAnalyze}
            disabled={loading}
            style={[styles.analyzeBtn, { backgroundColor: colors.primary }]}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="flash" size={18} color="#FFFFFF" />
                <Text style={styles.analyzeBtnText}>Analyze Fault & Fair PKR Price</Text>
              </>
            )}
          </TouchableOpacity>

          {result && (
            <View
              style={[
                styles.resultCard,
                { backgroundColor: colors.surface, borderColor: colors.primary },
              ]}
            >
              <View style={styles.resultTop}>
                <View style={[styles.badge, { backgroundColor: isDark ? '#1E3A8A' : '#DBEAFE' }]}>
                  <Text style={[styles.badgeText, { color: isDark ? '#93C5FD' : '#1D4ED8' }]}>
                    {result.category}
                  </Text>
                </View>
                <View
                  style={[
                    styles.badge,
                    {
                      backgroundColor:
                        result.urgency === 'Emergency' ? '#FEE2E2' : colors.warningLight,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      { color: result.urgency === 'Emergency' ? '#B91C1C' : colors.warning },
                    ]}
                  >
                    {result.urgency}
                  </Text>
                </View>
              </View>

              <Text style={[styles.resultTitle, { color: colors.text }]}>{result.suggestedTitle}</Text>
              <Text style={[styles.priceRange, { color: colors.success }]}>
                Fair Estimate: Rs. {result.minPricePkr.toLocaleString()} – Rs.{' '}
                {result.maxPricePkr.toLocaleString()}
              </Text>
              <Text style={[styles.metaLine, { color: colors.textSecondary }]}>
                Likely Part: <Text style={{ color: colors.text, fontWeight: '700' }}>{result.likelyPart}</Text>
              </Text>
              <Text style={[styles.adviceBox, { backgroundColor: colors.background, color: colors.textSecondary }]}>
                Tip: {result.advice}
              </Text>

              <TouchableOpacity
                onPress={handleBook}
                style={[styles.bookBtn, { backgroundColor: colors.accent }]}
              >
                <Text style={styles.bookBtnText}>Book This Fix Now</Text>
                <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    borderBottomWidth: 1,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 16, fontWeight: '800' },
  body: { padding: Spacing.md, gap: 14 },
  subtitle: { fontSize: 13, lineHeight: 19 },
  photoActions: { flexDirection: 'row', gap: 10 },
  photoBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  photoBtnText: { fontSize: 13, fontWeight: '700' },
  previewBox: { position: 'relative', alignSelf: 'flex-start' },
  previewImg: { width: 120, height: 120, borderRadius: BorderRadius.md },
  removeImgBtn: { position: 'absolute', top: -8, right: -8, backgroundColor: '#FFF', borderRadius: 12 },
  textArea: {
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    padding: 12,
    minHeight: 88,
    textAlignVertical: 'top',
    fontSize: 14,
  },
  analyzeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: BorderRadius.md,
  },
  analyzeBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  resultCard: { borderWidth: 1.5, borderRadius: BorderRadius.lg, padding: Spacing.md, gap: 8 },
  resultTop: { flexDirection: 'row', gap: 8 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: BorderRadius.full },
  badgeText: { fontSize: 11, fontWeight: '800' },
  resultTitle: { fontSize: 17, fontWeight: '800' },
  priceRange: { fontSize: 16, fontWeight: '800' },
  metaLine: { fontSize: 13 },
  adviceBox: { padding: 10, borderRadius: BorderRadius.sm, fontSize: 12, lineHeight: 17 },
  bookBtn: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: BorderRadius.md,
  },
  bookBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
});
