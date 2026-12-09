import React, { useState, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  Image,
  Modal,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, BorderRadius, Shadows, ColorsType } from '@/constants/Theme';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';
import { Header } from '@/components/Header';
import { Button } from '@/components/Button';
import { StatusBadge } from '@/components/StatusBadge';
import { PhoneVerificationModal } from '@/components/PhoneVerificationModal';
import { QRBadgeModal } from '@/components/QRBadgeModal';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';

export default function ProviderProfileScreen() {
  const { colors, isDark } = useTheme();
  const { language, toggleLanguage } = useLanguage();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const router = useRouter();
  const { user, profile, providerData, logout, toggleAvailability, isMockMode, isPhoneVerified, setPhoneVerified } = useAuth();
  const [phoneModalVisible, setPhoneModalVisible] = useState(false);
  const [qrModalVisible, setQrModalVisible] = useState(false);
  const [cnicModalVisible, setCnicModalVisible] = useState(false);
  const [cnicNumber, setCnicNumber] = useState(providerData?.cnic_number || '');
  const [cnicFrontUri, setCnicFrontUri] = useState<string | null>(providerData?.cnic_front_url || null);
  const [cnicBackUri, setCnicBackUri] = useState<string | null>(providerData?.cnic_back_url || null);

  const pickCnicPhoto = async (setter: (uri: string) => void) => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
    });
    if (!res.canceled && res.assets?.[0]?.uri) {
      setter(res.assets[0].uri);
    }
  };

  const handleSaveCnic = async () => {
    if (!cnicNumber.trim() || cnicNumber.trim().length < 13) {
      Alert.alert('Valid CNIC Required', 'Enter your 13-digit CNIC number (e.g. 37405-1234567-1).');
      return;
    }
    try {
      const uid = user?.id || profile?.id;
      if (uid && !isMockMode) {
        const { error } = await supabase
          .from('service_providers')
          .update({
            cnic_number: cnicNumber.trim(),
            cnic_front_url: cnicFrontUri,
            cnic_back_url: cnicBackUri,
            verification_badge: true,
          })
          .eq('id', uid);
        if (error) {
          Alert.alert('Upload Error', error.message);
          return;
        }
      }
      setCnicModalVisible(false);
      Alert.alert('CNIC Submitted! 🛡️', 'Your CNIC documents have been saved for verification.');
    } catch {
      Alert.alert('Error', 'Unable to save CNIC details right now.');
    }
  };


  const handleLogout = () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out of FixMate Pro?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            await logout();
            router.replace('/(auth)/welcome');
          },
        },
      ]
    );
  };

  const trade = providerData?.trade || 'Electrician';
  const experienceYears = providerData?.experience_years ?? 1;
  const isAvailable = providerData?.is_available ?? true;
  const approvalStatus = providerData?.approval_status || 'approved';
  const hourlyRate = providerData?.hourly_rate ?? 1000;
  const ratingScore = (providerData?.rating ?? 5.0).toFixed(1);
  const completedJobsCount = providerData?.completed_jobs ?? 0;
  const bio =
    providerData?.bio ||
    'Experienced trade specialist providing electrical diagnostics, home wiring, UPS installation, and appliance maintenance.';

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header title="Provider Profile" subtitle="Your FixMate Pro business account" />
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Card */}
        <View style={[styles.profileCard, Shadows.card]}>
          <View style={styles.avatarCircle}>
            {profile?.avatar_url ? (
              <Image source={{ uri: profile.avatar_url }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarInitials}>
                {profile?.full_name
                  ? profile.full_name
                      .split(' ')
                      .map((n) => n[0])
                      .join('')
                      .substring(0, 2)
                      .toUpperCase()
                  : 'PR'}
              </Text>
            )}
          </View>

          <View style={styles.profileInfo}>
            <Text style={styles.userName}>{profile?.full_name || 'Tariq Mehmood'}</Text>
            <View style={styles.tradeBadge}>
              <Ionicons name="construct" size={12} color="#FFFFFF" />
              <Text style={styles.tradeBadgeText}>{trade}</Text>
            </View>
            <View style={styles.statusRow}>
              <Text style={styles.statusLabel}>Verification: </Text>
              <StatusBadge status={approvalStatus} />
            </View>
          </View>
        </View>

        {/* Availability Switch */}
        <View style={styles.sectionCard}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchTitle}>Accepting New Job Requests</Text>
              <Text style={styles.switchSubtitle}>
                Toggle off if you are occupied with an existing client or off duty.
              </Text>
            </View>
            <Switch
              value={isAvailable}
              onValueChange={toggleAvailability}
              trackColor={{ false: colors.border, true: colors.successLight }}
              thumbColor={isAvailable ? colors.success : colors.textMuted}
            />
          </View>
        </View>

        {/* Professional Stats */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeader}>Service Record</Text>
          <View style={styles.statsRow}>
            <View style={styles.statCol}>
              <Text style={styles.statNum}>{ratingScore} ★</Text>
              <Text style={styles.statLbl}>Rating Score</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={styles.statNum}>{experienceYears} Yrs</Text>
              <Text style={styles.statLbl}>Field Experience</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={styles.statNum}>{completedJobsCount}</Text>
              <Text style={styles.statLbl}>Completed Jobs</Text>
            </View>
          </View>
        </View>

        {/* Bio / Description */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeader}>Professional Summary</Text>
          <Text style={styles.bioText}>{bio}</Text>
        </View>

        {/* Contact info */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeader}>Business Details</Text>

          <View style={styles.infoRow}>
            <Ionicons name="mail-outline" size={18} color={colors.textSecondary} />
            <View style={styles.infoCol}>
              <Text style={styles.infoLabel}>Email</Text>
              <Text style={styles.infoVal}>{profile?.email || 'provider@fixmate.com'}</Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <Ionicons name="call-outline" size={18} color={colors.textSecondary} />
            <View style={styles.infoCol}>
              <View style={styles.phoneLabelRow}>
                <Text style={styles.infoLabel}>Contact Number</Text>
                {isPhoneVerified || profile?.is_phone_verified ? (
                  <View style={styles.verifiedTag}>
                    <Ionicons name="shield-checkmark" size={11} color={isDark ? '#6EE7B7' : '#15803D'} />
                    <Text style={styles.verifiedTagText}>Verified Pro</Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.verifyBtn}
                    onPress={() => setPhoneModalVisible(true)}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="shield-outline" size={11} color={colors.primary} />
                    <Text style={styles.verifyBtnText}>Verify Free</Text>
                  </TouchableOpacity>
                )}
              </View>
              <Text style={styles.infoVal}>{profile?.phone || '+92 300 9876543'}</Text>
            </View>
          </View>


          <View style={styles.infoRow}>
            <Ionicons name="cash-outline" size={18} color={colors.textSecondary} />
            <View style={styles.infoCol}>
              <Text style={styles.infoLabel}>Standard Visit Fee</Text>
              <Text style={styles.infoVal}>Rs. {hourlyRate.toLocaleString()} / visit</Text>
            </View>
          </View>
        </View>

        {/* Pro Support */}
        <View style={styles.sectionCard}>
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setQrModalVisible(true)}
          >
            <Ionicons name="qr-code-outline" size={20} color={colors.primary} />
            <Text style={styles.menuRowText}>Doorstep QR Verified Ustad Badge</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setCnicModalVisible(true)}
          >
            <Ionicons name="card-outline" size={20} color={colors.success} />
            <Text style={styles.menuRowText}>CNIC & Background Verification</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={toggleLanguage}
          >
            <Ionicons name="language-outline" size={20} color={colors.primary} />
            <Text style={styles.menuRowText}>
              Language: {language === 'ur' ? 'اردو (Urdu)' : 'English'}
            </Text>
            <Ionicons name="swap-horizontal-outline" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => Alert.alert('Provider Helpdesk', 'FixMate Pro Helpline: 042-111-FIXPRO\nWhatsApp: +92 312 FIXMATE')}
          >
            <Ionicons name="headset-outline" size={20} color={colors.accent} />
            <Text style={styles.menuRowText}>Provider Hotline & WhatsApp</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => Alert.alert('Safety Standards', 'Maintain safety protocols, wear company jacket, and carry your CNIC.')}
          >
            <Ionicons name="shield-outline" size={20} color={colors.success} />
            <Text style={styles.menuRowText}>Safety & Code of Conduct</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Mode info */}
        <View style={styles.systemBox}>
          <Text style={styles.systemText}>FixMate Provider Edition v1.0.0</Text>
          <Text style={styles.systemSubtext}>
            Mode: {isMockMode ? 'Local Preview Mode' : 'Supabase Cloud Connected'}
          </Text>
        </View>

        {/* Logout */}
        <Button
          title="Log Out of Provider Portal"
          variant="danger"
          size="lg"
          icon={<Ionicons name="log-out-outline" size={20} color="#FFFFFF" />}
          onPress={handleLogout}
          style={styles.logoutBtn}
        />
      </ScrollView>

      <PhoneVerificationModal
        visible={phoneModalVisible}
        initialPhone={profile?.phone || '+92 300 9876543'}
        onClose={() => setPhoneModalVisible(false)}
        onSuccess={(verifiedPhone) => {
          setPhoneVerified(verifiedPhone);
          Alert.alert(
            'Provider Phone Verified! 🎉',
            `Your number ${verifiedPhone} has been verified as an official FixMate Pro contact.`
          );
        }}
        title="Verify Provider Phone"
        description="Verify your trade business phone number with free instant OTP to receive customer call notifications and job dispatch alerts."
      />

      <QRBadgeModal
        visible={qrModalVisible}
        onClose={() => setQrModalVisible(false)}
        providerId={user?.id || profile?.id || 'prov-1'}
        providerName={profile?.full_name || 'Tariq Mehmood'}
        trade={trade}
        rating={Number(ratingScore)}
        completedJobs={completedJobsCount}
        isCnicVerified={approvalStatus === 'approved'}
      />

      <Modal
        visible={cnicModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCnicModalVisible(false)}
      >
        <View style={styles.cnicOverlay}>
          <View style={[styles.cnicCard, { backgroundColor: colors.surface }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>CNIC Verification</Text>
              <TouchableOpacity onPress={() => setCnicModalVisible(false)}>
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>
            <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 10 }}>
              Upload your CNIC front & back to earn the Verified Ustad badge and higher customer trust.
            </Text>
            <TextInput
              style={{
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: BorderRadius.md,
                paddingHorizontal: 12,
                paddingVertical: 10,
                fontSize: 14,
                color: colors.text,
                backgroundColor: colors.background,
                marginBottom: 10,
              }}
              value={cnicNumber}
              onChangeText={setCnicNumber}
              placeholder="CNIC Number (e.g. 37405-1234567-1)"
              placeholderTextColor={colors.textMuted}
            />
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
              <TouchableOpacity
                style={[styles.cnicPickBtn, { borderColor: colors.primary }]}
                onPress={() => pickCnicPhoto(setCnicFrontUri)}
              >
                <Ionicons name="image-outline" size={18} color={colors.primary} />
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>
                  {cnicFrontUri ? 'Front Added ✓' : 'CNIC Front'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.cnicPickBtn, { borderColor: colors.primary }]}
                onPress={() => pickCnicPhoto(setCnicBackUri)}
              >
                <Ionicons name="image-outline" size={18} color={colors.primary} />
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>
                  {cnicBackUri ? 'Back Added ✓' : 'CNIC Back'}
                </Text>
              </TouchableOpacity>
            </View>
            <Button title="Submit CNIC for Verification" onPress={handleSaveCnic} size="lg" />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}


const createStyles = (colors: ColorsType, isDark: boolean) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    container: {
      padding: Spacing.md,
      paddingBottom: Spacing.xl,
    },
    profileCard: {
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.lg,
      padding: Spacing.lg,
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: Spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    avatarCircle: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: Spacing.md,
      overflow: 'hidden',
    },
    avatarImage: {
      width: 64,
      height: 64,
      borderRadius: 32,
    },
    avatarInitials: {
      fontSize: 22,
      fontWeight: '800',
      color: '#FFFFFF',
    },
    profileInfo: {
      flex: 1,
    },
    userName: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.text,
    },
    tradeBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.primary,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: BorderRadius.xs,
      alignSelf: 'flex-start',
      marginTop: 4,
      gap: 4,
    },
    tradeBadgeText: {
      fontSize: 11,
      fontWeight: '700',
      color: '#FFFFFF',
    },
    statusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 6,
    },
    statusLabel: {
      fontSize: 11,
      color: colors.textSecondary,
      fontWeight: '500',
    },
    sectionCard: {
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.lg,
      padding: Spacing.md,
      marginBottom: Spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    switchTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.text,
    },
    switchSubtitle: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
      lineHeight: 16,
      paddingRight: 8,
    },
    sectionHeader: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
      marginBottom: Spacing.sm,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    statsRow: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      alignItems: 'center',
      paddingVertical: Spacing.sm,
    },
    statCol: {
      alignItems: 'center',
    },
    statNum: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.primary,
    },
    statLbl: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 2,
    },
    statDivider: {
      width: 1,
      height: 30,
      backgroundColor: colors.divider,
    },
    bioText: {
      fontSize: 13,
      color: colors.text,
      lineHeight: 19,
    },
    infoRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      marginBottom: Spacing.sm,
      gap: 12,
    },
    infoCol: {
      flex: 1,
    },
    infoLabel: {
      fontSize: 11,
      color: colors.textSecondary,
      fontWeight: '500',
    },
    infoVal: {
      fontSize: 13,
      color: colors.text,
      fontWeight: '600',
      marginTop: 1,
    },
    menuRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.divider,
      gap: 12,
    },
    menuRowText: {
      flex: 1,
      fontSize: 14,
      fontWeight: '600',
      color: colors.text,
    },
    systemBox: {
      alignItems: 'center',
      marginVertical: Spacing.md,
    },
    systemText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    systemSubtext: {
      fontSize: 11,
      color: colors.textMuted,
      marginTop: 2,
    },
    logoutBtn: {
      marginTop: Spacing.sm,
    },
    phoneLabelRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 2,
    },
    verifiedTag: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      backgroundColor: colors.successLight,
      paddingHorizontal: 7,
      paddingVertical: 1,
      borderRadius: BorderRadius.full,
    },
    verifiedTagText: {
      fontSize: 10,
      fontWeight: '700',
      color: isDark ? '#6EE7B7' : '#15803D',
    },
    cnicOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      justifyContent: 'flex-end',
    },
    cnicCard: {
      borderTopLeftRadius: BorderRadius.xl,
      borderTopRightRadius: BorderRadius.xl,
      padding: Spacing.lg,
    },
    cnicPickBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 12,
      borderRadius: BorderRadius.md,
      borderWidth: 1,
      borderStyle: 'dashed',
    },
    verifyBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      backgroundColor: colors.accentLight,
      paddingHorizontal: 8,
      paddingVertical: 1,
      borderRadius: BorderRadius.full,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    verifyBtnText: {
      fontSize: 10,
      fontWeight: '700',
      color: isDark ? '#E0F2FE' : colors.primary,
    },
  });

