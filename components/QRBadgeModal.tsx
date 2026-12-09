import React from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { Spacing, BorderRadius } from '@/constants/Theme';

interface QRBadgeModalProps {
  visible: boolean;
  onClose: () => void;
  providerId: string;
  providerName: string;
  trade: string;
  rating: number;
  completedJobs: number;
  isCnicVerified?: boolean;
}

export function QRBadgeModal({
  visible,
  onClose,
  providerId,
  providerName,
  trade,
  rating,
  completedJobs,
  isCnicVerified,
}: QRBadgeModalProps) {
  const { colors } = useTheme();
  const payload = `fixmate://verify-pro/${providerId}?name=${encodeURIComponent(providerName)}&trade=${encodeURIComponent(trade)}`;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.topRow}>
            <View style={styles.verifiedRow}>
              <Ionicons name="shield-checkmark" size={18} color={colors.success} />
              <Text style={[styles.verifiedText, { color: colors.success }]}>
                {isCnicVerified ? 'CNIC & Skill Verified Ustad' : 'FixMate Pro ID'}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color={colors.text} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.name, { color: colors.text }]}>{providerName}</Text>
          <Text style={[styles.trade, { color: colors.textSecondary }]}>
            {trade} • {rating.toFixed(1)} ★ ({completedJobs} jobs)
          </Text>

          <View style={styles.qrBox}>
            <QRCode value={payload} size={180} />
          </View>

          <Text style={[styles.hint, { color: colors.textSecondary }]}>
            Show this QR ID at the customer’s doorstep to verify your live FixMate identity before starting work.
          </Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    padding: Spacing.lg,
    alignItems: 'center',
  },
  topRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  verifiedRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  verifiedText: { fontSize: 12, fontWeight: '800' },
  name: { fontSize: 20, fontWeight: '800', textAlign: 'center' },
  trade: { fontSize: 13, marginTop: 2, marginBottom: 18 },
  qrBox: {
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: BorderRadius.lg,
    marginBottom: 16,
  },
  hint: { fontSize: 12, textAlign: 'center', lineHeight: 18 },
});
