import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Modal,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, BorderRadius, Shadows } from '@/constants/Theme';
import { useTheme } from '@/context/ThemeContext';
import {
  validatePakistaniPhone,
  sendFreePhoneOTP,
  verifyPhoneOTP,
} from '@/lib/phoneVerification';

interface PhoneVerificationModalProps {
  visible: boolean;
  initialPhone?: string;
  onClose: () => void;
  onSuccess: (verifiedPhone: string) => void;
  title?: string;
  description?: string;
}

export function PhoneVerificationModal({
  visible,
  initialPhone = '',
  onClose,
  onSuccess,
  title = 'Verify Phone Number',
  description = 'An SMS OTP will be sent to your number via your registered SMS gateway.',
}: PhoneVerificationModalProps) {
  const { colors, isDark } = useTheme();
  const [phoneNumber, setPhoneNumber] = useState(initialPhone);
  const [step, setStep] = useState<'input' | 'otp' | 'success'>('input');
  const [otpCode, setOtpCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [sentChannel, setSentChannel] = useState<'sms' | 'whatsapp'>('sms');

  // Resend countdown
  const [countdown, setCountdown] = useState(60);
  const timerRef = useRef<any>(null);

  useEffect(() => {
    if (visible) {
      if (initialPhone) {
        setPhoneNumber(initialPhone);
      }
      setOtpCode('');
      setErrorMsg('');
      setSuccessMsg('');
      setStep('input');
    }
  }, [visible, initialPhone]);

  useEffect(() => {
    if (step === 'otp' && countdown > 0) {
      timerRef.current = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [step, countdown]);

  const handleSendCode = async (channel: 'sms' | 'whatsapp' = 'sms') => {
    setErrorMsg('');
    const validation = validatePakistaniPhone(phoneNumber);
    if (!validation.isValid) {
      setErrorMsg(validation.error || 'Please enter a valid Pakistani mobile number.');
      return;
    }

    try {
      setLoading(true);
      const res = await sendFreePhoneOTP(phoneNumber, channel);

      setPhoneNumber(res.formattedPhone);
      setSentChannel(channel);
      setStep('otp');
      setCountdown(60);

      if (channel === 'whatsapp' && res.whatsappUrl) {
        Linking.openURL(res.whatsappUrl).catch(() => {
          // Fallback if WhatsApp is not installed
        });
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not send verification code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async () => {
    setErrorMsg('');
    if (!otpCode.trim()) {
      setErrorMsg('Please enter the 6-digit verification code.');
      return;
    }

    try {
      setLoading(true);
      const res = await verifyPhoneOTP(phoneNumber, otpCode);

      if (res.success) {
        setStep('success');
        setSuccessMsg(res.message);
        setTimeout(() => {
          onSuccess(phoneNumber);
          onClose();
        }, 1200);
      } else {
        setErrorMsg(res.message);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Verification failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const greenAccent = isDark ? '#6EE7B7' : '#15803D';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.modalOverlay, { backgroundColor: colors.modalBackdrop }]}
      >
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          activeOpacity={1}
        />
        <View style={[styles.modalCard, Shadows.modal, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }]}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <View style={styles.headerTitleBox}>
              <View style={[styles.shieldIcon, { backgroundColor: colors.primary }]}>
                <Ionicons name="shield-checkmark" size={18} color="#FFFFFF" />
              </View>
              <Text style={[styles.modalTitle, { color: colors.text }]}>{title}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { backgroundColor: colors.background }]}>
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.modalDescription, { color: colors.textSecondary }]}>{description}</Text>

          {/* Error Message */}
          {Boolean(errorMsg) && (
            <View style={[styles.errorBanner, { backgroundColor: colors.dangerLight }]}>
              <Ionicons name="alert-circle" size={16} color={colors.danger} />
              <Text style={[styles.errorBannerText, { color: colors.danger }]}>{errorMsg}</Text>
            </View>
          )}

          {/* STEP 1: Input Phone */}
          {step === 'input' && (
            <View style={styles.bodyContent}>
              <Text style={[styles.fieldLabel, { color: colors.text }]}>Mobile Number (Pakistan)</Text>
              <View style={[styles.phoneInputRow, { backgroundColor: colors.inputBackground, borderColor: colors.inputBorder }]}>
                <View style={[styles.flagBox, { backgroundColor: colors.background, borderRightColor: colors.border }]}>
                  <Text style={styles.flagText}>🇵🇰</Text>
                  <Text style={[styles.countryCode, { color: colors.text }]}>+92</Text>
                </View>
                <TextInput
                  style={[styles.phoneTextInput, { color: colors.text }]}
                  placeholder="300 1234567"
                  placeholderTextColor={colors.textMuted}
                  value={phoneNumber}
                  onChangeText={(text) => {
                    setPhoneNumber(text);
                    setErrorMsg('');
                  }}
                  keyboardType="phone-pad"
                  autoFocus
                />
              </View>

              <Text style={[styles.freeNoticeText, { color: greenAccent }]}>
                📱 Free SMS OTP — sent via your connected SMS gateway.
              </Text>

              {/* Primary: SMS */}
              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: colors.primary }, loading && styles.btnDisabled]}
                onPress={() => handleSendCode('sms')}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="chatbubble-ellipses-outline" size={18} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>Send SMS Code</Text>
                  </>
                )}
              </TouchableOpacity>

              {/* Alternative: WhatsApp */}
              <View style={styles.channelDivider}>
                <View style={[styles.dividerLine, { backgroundColor: colors.divider }]} />
                <Text style={[styles.dividerText, { color: colors.textMuted }]}>OR</Text>
                <View style={[styles.dividerLine, { backgroundColor: colors.divider }]} />
              </View>

              <TouchableOpacity
                style={[
                  styles.whatsappBtn,
                  { backgroundColor: colors.successLight, borderColor: colors.success },
                  loading && styles.btnDisabled,
                ]}
                onPress={() => handleSendCode('whatsapp')}
                disabled={loading}
              >
                <Ionicons name="logo-whatsapp" size={18} color={greenAccent} />
                <Text style={[styles.whatsappBtnText, { color: greenAccent }]}>Verify via WhatsApp</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* STEP 2: Enter OTP Code */}
          {step === 'otp' && (
            <View style={styles.bodyContent}>
              {/* Sent confirmation banner */}
              <View style={[styles.sentBanner, { backgroundColor: colors.successLight, borderColor: colors.success }]}>
                <Ionicons
                  name={sentChannel === 'whatsapp' ? 'logo-whatsapp' : 'chatbubble-ellipses'}
                  size={16}
                  color={sentChannel === 'whatsapp' ? greenAccent : colors.primary}
                />
                <Text style={[styles.sentBannerText, { color: greenAccent }]}>
                  {sentChannel === 'whatsapp'
                    ? 'WhatsApp opened — enter the OTP code sent there'
                    : `OTP sent to ${phoneNumber}`}
                </Text>
              </View>

              <Text style={[styles.fieldLabel, { color: colors.text }]}>Enter 6-Digit Code</Text>
              <TextInput
                style={[
                  styles.otpInput,
                  { backgroundColor: colors.inputBackground, borderColor: colors.primary, color: colors.text },
                ]}
                placeholder="• • • • • •"
                placeholderTextColor={colors.textMuted}
                value={otpCode}
                onChangeText={(t) => {
                  setOtpCode(t);
                  setErrorMsg('');
                }}
                keyboardType="number-pad"
                maxLength={6}
                autoFocus
              />

              <View style={styles.resendRow}>
                <TouchableOpacity
                  onPress={() => {
                    setStep('input');
                    setOtpCode('');
                    setErrorMsg('');
                  }}
                  style={styles.editPhoneLink}
                >
                  <Ionicons name="pencil" size={12} color={colors.textSecondary} />
                  <Text style={[styles.editPhoneText, { color: colors.textSecondary }]}>Change Number</Text>
                </TouchableOpacity>

                {countdown > 0 ? (
                  <Text style={[styles.resendTimerText, { color: colors.textSecondary }]}>
                    Resend in <Text style={{ fontWeight: '700' }}>{countdown}s</Text>
                  </Text>
                ) : (
                  <TouchableOpacity
                    onPress={() => handleSendCode(sentChannel)}
                    disabled={loading}
                  >
                    <Text style={[styles.resendActiveText, { color: colors.primary }]}>Resend OTP</Text>
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity
                style={[
                  styles.primaryBtn,
                  { backgroundColor: colors.primary },
                  (!otpCode.trim() || loading) && styles.btnDisabled,
                ]}
                onPress={handleVerifyCode}
                disabled={!otpCode.trim() || loading}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>Verify & Confirm</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}

          {/* STEP 3: Success State */}
          {step === 'success' && (
            <View style={styles.successContainer}>
              <View style={[styles.successIconBox, { backgroundColor: colors.success }]}>
                <Ionicons name="checkmark" size={36} color="#FFFFFF" />
              </View>
              <Text style={[styles.successTitle, { color: colors.text }]}>Phone Verified!</Text>
              <Text style={[styles.successSubtitle, { color: colors.textSecondary }]}>
                {successMsg || 'Your phone number has been successfully verified.'}
              </Text>
              <View style={[styles.verifiedBadgeRow, { backgroundColor: colors.successLight }]}>
                <Ionicons name="shield-checkmark" size={16} color={greenAccent} />
                <Text style={[styles.verifiedPhoneText, { color: greenAccent }]}>{phoneNumber}</Text>
              </View>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.md,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  headerTitleBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  shieldIcon: {
    width: 28,
    height: 28,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  closeBtn: {
    padding: 4,
    borderRadius: BorderRadius.full,
  },
  modalDescription: {
    fontSize: 12,
    lineHeight: 17,
    marginBottom: Spacing.md,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
    gap: 6,
  },
  errorBannerText: {
    fontSize: 12,
    flex: 1,
    fontWeight: '600',
  },
  bodyContent: {
    width: '100%',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  phoneInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
    height: 48,
    marginBottom: 8,
  },
  flagBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: '100%',
    borderRightWidth: 1,
    gap: 6,
  },
  flagText: {
    fontSize: 18,
  },
  countryCode: {
    fontSize: 14,
    fontWeight: '700',
  },
  phoneTextInput: {
    flex: 1,
    paddingHorizontal: 12,
    fontSize: 15,
    fontWeight: '600',
  },
  freeNoticeText: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: Spacing.md,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: BorderRadius.md,
    gap: 8,
    marginTop: 4,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  channelDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: Spacing.md,
    gap: 8,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  whatsappBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  whatsappBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },

  // Sent confirmation banner
  sentBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    marginBottom: Spacing.md,
  },
  sentBannerText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },

  // OTP input
  otpInput: {
    borderWidth: 1.5,
    borderRadius: BorderRadius.md,
    height: 52,
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 12,
    marginBottom: Spacing.sm,
  },
  resendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  editPhoneLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  editPhoneText: {
    fontSize: 12,
    fontWeight: '500',
  },
  resendTimerText: {
    fontSize: 12,
  },
  resendActiveText: {
    fontSize: 12,
    fontWeight: '700',
  },

  // Success view
  successContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.lg,
  },
  successIconBox: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  successTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  successSubtitle: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: Spacing.md,
  },
  verifiedBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
  },
  verifiedPhoneText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
