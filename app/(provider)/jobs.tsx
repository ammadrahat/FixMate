import React, { useState, useMemo, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
  Image,
  Linking,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, BorderRadius, Shadows, ColorsType } from '@/constants/Theme';
import { useTheme } from '@/context/ThemeContext';
import { Header } from '@/components/Header';
import { EmptyState } from '@/components/EmptyState';
import { StatusBadge } from '@/components/StatusBadge';
import { JobChatModal } from '@/components/JobChatModal';
import { QRBadgeModal } from '@/components/QRBadgeModal';
import { useAuth } from '@/context/AuthContext';
import { useSyncedOrders, SyncStatusBadge } from '@/context/SyncContext';
import { supabase } from '@/lib/supabase';
import { JobOrder, JobPartsRequest } from '@/types';

export default function ProviderJobsScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const { user, profile, providerData } = useAuth();
  const currentProviderId = user?.id || profile?.id || 'prov-1';
  const { orders, completeOrder, refreshOrders } = useSyncedOrders();

  const [activeTab, setActiveTab] = useState<'ongoing' | 'completed'>('ongoing');
  const [partsByOrder, setPartsByOrder] = useState<Record<string, JobPartsRequest[]>>({});

  // Modals state
  const [chatJob, setChatJob] = useState<JobOrder | null>(null);
  const [qrJob, setQrJob] = useState<JobOrder | null>(null);
  const [otpJob, setOtpJob] = useState<JobOrder | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [beforePhotoUri, setBeforePhotoUri] = useState<string | null>(null);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);

  const [partsJob, setPartsJob] = useState<JobOrder | null>(null);
  const [partName, setPartName] = useState('');
  const [partCost, setPartCost] = useState('');
  const [partPhotoUri, setPartPhotoUri] = useState<string | null>(null);
  const [isSubmittingPart, setIsSubmittingPart] = useState(false);

  const [completeJob, setCompleteJob] = useState<JobOrder | null>(null);
  const [afterPhotoUri, setAfterPhotoUri] = useState<string | null>(null);
  const [isCompleting, setIsCompleting] = useState(false);

  useEffect(() => {
    const orderIds = orders.map((o) => o.id).filter((id) => id.length > 20);
    if (orderIds.length === 0) return;
    (async () => {
      try {
        const { data } = await supabase
          .from('job_parts_requests')
          .select('*')
          .in('order_id', orderIds);
        if (data) {
          const grouped: Record<string, JobPartsRequest[]> = {};
          (data as JobPartsRequest[]).forEach((p) => {
            grouped[p.order_id] = [...(grouped[p.order_id] || []), p];
          });
          setPartsByOrder(grouped);
        }
      } catch {}
    })();
  }, [orders]);

  const pickPhoto = async (onPicked: (uri: string) => void) => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.65,
    });
    if (!res.canceled && res.assets?.[0]?.uri) {
      onPicked(res.assets[0].uri);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpJob) return;
    if (otpInput.trim().length < 4) {
      Alert.alert('OTP Required', 'Ask the customer for their 4-digit Start OTP.');
      return;
    }
    setIsVerifyingOtp(true);
    try {
      const { data, error } = await supabase.rpc('verify_start_otp', {
        p_order_id: otpJob.id,
        p_otp: otpInput.trim(),
        p_before_photo_url: beforePhotoUri,
      });
      if (error || data?.success === false) {
        Alert.alert('OTP Mismatch', error?.message || data?.error || 'Invalid 4-digit Start OTP.');
        return;
      }
      setOtpJob(null);
      setOtpInput('');
      setBeforePhotoUri(null);
      await refreshOrders();
      Alert.alert('Work Started! 🛠️', 'OTP verified and job is now In Progress.');
    } catch {
      Alert.alert('Error', 'Unable to verify OTP right now.');
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleSubmitPartQuote = async () => {
    if (!partsJob) return;
    const cost = Number(partCost);
    if (!partName.trim() || !cost || cost <= 0) {
      Alert.alert('Missing Details', 'Enter the spare part name and valid PKR cost.');
      return;
    }
    setIsSubmittingPart(true);
    try {
      const { error } = await supabase.from('job_parts_requests').insert([
        {
          order_id: partsJob.id,
          provider_id: currentProviderId,
          part_name: partName.trim(),
          estimated_cost: cost,
          photo_url: partPhotoUri,
          status: 'pending',
        },
      ]);
      if (error) {
        Alert.alert('Error', error.message);
        return;
      }
      setPartsJob(null);
      setPartName('');
      setPartCost('');
      setPartPhotoUri(null);
      await refreshOrders();
      Alert.alert('Quote Sent', 'Customer has been notified to approve this spare part.');
    } catch {
      Alert.alert('Error', 'Failed to send spare-part quote.');
    } finally {
      setIsSubmittingPart(false);
    }
  };

  const handleConfirmComplete = async () => {
    if (!completeJob) return;
    setIsCompleting(true);
    try {
      await completeOrder(completeJob.id, afterPhotoUri || undefined);
      setCompleteJob(null);
      setAfterPhotoUri(null);
      Alert.alert(
        'Job Completed! 🎉',
        '15-Day Warranty Vault is now active for the customer and your payout is recorded.'
      );
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to complete job.');
    } finally {
      setIsCompleting(false);
    }
  };

  const ongoingJobs = orders.filter(
    (o) =>
      (o.status === 'in_progress' || o.status === 'accepted') &&
      o.provider_id === currentProviderId
  );

  const completedJobs = orders.filter(
    (o) => o.status === 'completed' && o.provider_id === currentProviderId
  );

  const displayedJobs = activeTab === 'ongoing' ? ongoingJobs : completedJobs;

  const handleMarkComplete = (jobId: string) => {
    Alert.alert(
      'Complete Job',
      'Have you finished all work and received payment confirmation from the customer?',
      [
        { text: 'Not yet', style: 'cancel' },
        {
          text: 'Yes, Complete',
          onPress: async () => {
            try {
              await completeOrder(jobId);
              Alert.alert('Job Completed! 🎉', 'The job has been marked complete and moved to your Completed Jobs tab.');
            } catch (err: any) {
              Alert.alert('Error', err?.message || 'Failed to complete job.');
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header title="My Jobs" subtitle="Track in-progress service visits and earnings" />
      <View style={styles.container}>
        <SyncStatusBadge />
        {/* Tab switcher */}
        <View style={styles.tabBar}>
          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'ongoing' && styles.tabItemActive]}
            onPress={() => setActiveTab('ongoing')}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === 'ongoing' && styles.tabTextActive,
              ]}
            >
              Ongoing Jobs ({ongoingJobs.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'completed' && styles.tabItemActive]}
            onPress={() => setActiveTab('completed')}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === 'completed' && styles.tabTextActive,
              ]}
            >
              Completed Jobs ({completedJobs.length})
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
        >
          {displayedJobs.length === 0 ? (
            <EmptyState
              icon={activeTab === 'ongoing' ? 'briefcase-outline' : 'trophy-outline'}
              title={activeTab === 'ongoing' ? 'No Ongoing Jobs' : 'No Completed Jobs Yet'}
              description={
                activeTab === 'ongoing'
                  ? 'You do not have any jobs currently in progress. Head to the Job Requests tab to accept incoming leads.'
                  : 'Jobs you finish and receive payment for will be permanently archived here for your records.'
              }
            />
          ) : (
            displayedJobs.map((job) => (
              <View key={job.id} style={[styles.jobCard, Shadows.card]}>
                <View style={styles.cardHeader}>
                  <View>
                    <Text style={styles.jobId}>#{job.id}</Text>
                    <Text style={styles.customerName}>
                      {job.customer_name || 'Valued Customer'}
                    </Text>
                  </View>
                  <StatusBadge status={job.status} />
                </View>

                <Text style={styles.serviceTitle}>{job.service_title}</Text>

                <View style={styles.metaRow}>
                  <Ionicons name="location-outline" size={15} color={colors.textSecondary} />
                  <Text style={styles.metaText}>
                    {job.address}{job.city ? `, ${job.city}` : ''}
                  </Text>
                </View>

                <View style={styles.metaRow}>
                  <Ionicons name="time-outline" size={15} color={colors.textSecondary} />
                  <Text style={styles.metaText}>{job.scheduled_date}</Text>
                </View>

                <View style={styles.metaRow}>
                  <Ionicons name="call-outline" size={15} color={colors.textSecondary} />
                  <Text style={styles.metaText}>
                    {job.customer_phone || '+92 300 1234567'}
                  </Text>
                  {job.customer_phone_verified && (
                    <View style={styles.verifiedPhoneTag}>
                      <Ionicons name="shield-checkmark" size={10} color={isDark ? '#6EE7B7' : '#15803D'} />
                      <Text style={styles.verifiedPhoneTagText}>Verified</Text>
                    </View>
                  )}
                </View>

                {/* Quick Communication & Doorstep QR Row */}
                {job.status !== 'completed' && (
                  <View style={styles.quickActionRow}>
                    <TouchableOpacity
                      style={styles.quickChip}
                      onPress={() => setChatJob(job)}
                    >
                      <Ionicons name="chatbubble-ellipses-outline" size={14} color={colors.primary} />
                      <Text style={styles.quickChipText}>Chat</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.quickChip}
                      onPress={() => Linking.openURL(`tel:${job.customer_phone || '+923001234567'}`)}
                    >
                      <Ionicons name="call-outline" size={14} color={colors.success} />
                      <Text style={styles.quickChipText}>Call</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.quickChip}
                      onPress={() => setQrJob(job)}
                    >
                      <Ionicons name="qr-code-outline" size={14} color={colors.accent} />
                      <Text style={styles.quickChipText}>QR Badge</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* Spare Parts Requests List */}
                {(partsByOrder[job.id] || []).length > 0 && (
                  <View style={styles.partsBox}>
                    <Text style={styles.partsBoxTitle}>Spare Parts Quotes</Text>
                    {(partsByOrder[job.id] || []).map((pr) => (
                      <View key={pr.id} style={styles.partLine}>
                        <Text style={styles.partLineName}>
                          {pr.part_name} • Rs. {Number(pr.estimated_cost).toLocaleString()}
                        </Text>
                        <Text
                          style={[
                            styles.partLineStatus,
                            {
                              color:
                                pr.status === 'approved'
                                  ? colors.success
                                  : pr.status === 'rejected'
                                  ? colors.danger
                                  : colors.warning,
                            },
                          ]}
                        >
                          {pr.status.toUpperCase()}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}

                <View style={styles.footerRow}>
                  <View>
                    <Text style={styles.earningsLabel}>Your Payout</Text>
                    <Text style={styles.earningsValue}>
                      Rs. {job.amount.toLocaleString()}
                    </Text>
                  </View>

                  {job.status === 'accepted' ? (
                    <TouchableOpacity
                      style={[styles.completeBtn, { backgroundColor: colors.primary }]}
                      onPress={() => {
                        setOtpJob(job);
                        setOtpInput('');
                        setBeforePhotoUri(null);
                      }}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="key-outline" size={16} color="#FFFFFF" />
                      <Text style={styles.completeBtnText}>Enter Start OTP</Text>
                    </TouchableOpacity>
                  ) : job.status === 'in_progress' ? (
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity
                        style={[styles.completeBtn, { backgroundColor: colors.accent }]}
                        onPress={() => setPartsJob(job)}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="construct-outline" size={15} color="#FFFFFF" />
                        <Text style={styles.completeBtnText}>Add Part</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.completeBtn}
                        onPress={() => {
                          setCompleteJob(job);
                          setAfterPhotoUri(null);
                        }}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="camera-outline" size={15} color="#FFFFFF" />
                        <Text style={styles.completeBtnText}>Finish</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View style={styles.ratedPill}>
                      <Ionicons name="checkmark-circle" size={14} color={isDark ? '#6EE7B7' : '#15803D'} />
                      <Text style={styles.ratedText}>Completed</Text>
                    </View>
                  )}
                </View>
              </View>
            ))
          )}
        </ScrollView>
      </View>

      {/* Realtime Order Chat */}
      {chatJob && (
        <JobChatModal
          visible={Boolean(chatJob)}
          onClose={() => setChatJob(null)}
          orderId={chatJob.id}
          orderTitle={chatJob.service_title}
          currentUserId={currentProviderId}
          currentUserName={profile?.full_name || 'FixMate Ustad'}
          currentUserRole="provider"
          peerName={chatJob.customer_name || 'Customer'}
          peerPhone={chatJob.customer_phone}
        />
      )}

      {/* Doorstep QR Verification Badge */}
      {qrJob && (
        <QRBadgeModal
          visible={Boolean(qrJob)}
          onClose={() => setQrJob(null)}
          providerId={currentProviderId}
          providerName={profile?.full_name || 'Verified FixMate Ustad'}
          trade={providerData?.trade || 'Skilled Technician'}
          rating={providerData?.rating ?? 5.0}
          completedJobs={providerData?.completed_jobs ?? 0}
          isCnicVerified={providerData?.approval_status === 'approved'}
        />
      )}

      {/* Start-Job 4-Digit OTP + Before Photo Modal */}
      <Modal
        visible={Boolean(otpJob)}
        transparent
        animationType="slide"
        onRequestClose={() => setOtpJob(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Start Job with Customer OTP</Text>
              <TouchableOpacity onPress={() => setOtpJob(null)}>
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSub}>
              Ask {otpJob?.customer_name || 'the customer'} for the 4-digit Start OTP shown on their Orders tab.
            </Text>
            <TextInput
              style={styles.modalInput}
              keyboardType="number-pad"
              maxLength={4}
              value={otpInput}
              onChangeText={setOtpInput}
              placeholder="Enter 4-digit OTP (e.g. 4821)"
              placeholderTextColor={colors.textMuted}
            />
            <TouchableOpacity
              style={styles.photoPickerBtn}
              onPress={() => pickPhoto(setBeforePhotoUri)}
            >
              <Ionicons name="camera-outline" size={18} color={colors.primary} />
              <Text style={styles.photoPickerText}>
                {beforePhotoUri ? 'Before Photo Attached ✓' : 'Attach Before-Repair Photo (Optional)'}
              </Text>
            </TouchableOpacity>
            {beforePhotoUri && (
              <Image source={{ uri: beforePhotoUri }} style={styles.previewImage} />
            )}
            <TouchableOpacity
              style={[styles.completeBtn, { justifyContent: 'center', paddingVertical: 12, marginTop: 12 }]}
              onPress={handleVerifyOtp}
              disabled={isVerifyingOtp}
            >
              {isVerifyingOtp ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={styles.completeBtnText}>Verify OTP & Start Work</Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Spare-Parts Quote Modal */}
      <Modal
        visible={Boolean(partsJob)}
        transparent
        animationType="slide"
        onRequestClose={() => setPartsJob(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Request Spare-Part Approval</Text>
              <TouchableOpacity onPress={() => setPartsJob(null)}>
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSub}>
              Customer approves the exact part cost before installation — zero billing surprises.
            </Text>
            <TextInput
              style={styles.modalInput}
              value={partName}
              onChangeText={setPartName}
              placeholder="Part name (e.g. Brass Angle Valve)"
              placeholderTextColor={colors.textMuted}
            />
            <TextInput
              style={[styles.modalInput, { marginTop: 8 }]}
              keyboardType="numeric"
              value={partCost}
              onChangeText={setPartCost}
              placeholder="Estimated cost in PKR (e.g. 650)"
              placeholderTextColor={colors.textMuted}
            />
            <TouchableOpacity
              style={styles.photoPickerBtn}
              onPress={() => pickPhoto(setPartPhotoUri)}
            >
              <Ionicons name="receipt-outline" size={18} color={colors.primary} />
              <Text style={styles.photoPickerText}>
                {partPhotoUri ? 'Part / Receipt Photo Attached ✓' : 'Attach Damaged Part or Receipt Photo'}
              </Text>
            </TouchableOpacity>
            {partPhotoUri && (
              <Image source={{ uri: partPhotoUri }} style={styles.previewImage} />
            )}
            <TouchableOpacity
              style={[styles.completeBtn, { backgroundColor: colors.accent, justifyContent: 'center', paddingVertical: 12, marginTop: 12 }]}
              onPress={handleSubmitPartQuote}
              disabled={isSubmittingPart}
            >
              {isSubmittingPart ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={styles.completeBtnText}>Send Quote to Customer</Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Complete Job + After-Repair Photo Modal */}
      <Modal
        visible={Boolean(completeJob)}
        transparent
        animationType="slide"
        onRequestClose={() => setCompleteJob(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Complete Job & Activate Warranty</Text>
              <TouchableOpacity onPress={() => setCompleteJob(null)}>
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSub}>
              Attach an After-Repair photo for the customer’s 15-Day Warranty Vault and mark this job completed.
            </Text>
            <TouchableOpacity
              style={styles.photoPickerBtn}
              onPress={() => pickPhoto(setAfterPhotoUri)}
            >
              <Ionicons name="camera-outline" size={18} color={colors.primary} />
              <Text style={styles.photoPickerText}>
                {afterPhotoUri ? 'After-Repair Photo Attached ✓' : 'Attach After-Repair Photo (Optional)'}
              </Text>
            </TouchableOpacity>
            {afterPhotoUri && (
              <Image source={{ uri: afterPhotoUri }} style={styles.previewImage} />
            )}
            <TouchableOpacity
              style={[styles.completeBtn, { justifyContent: 'center', paddingVertical: 12, marginTop: 12 }]}
              onPress={handleConfirmComplete}
              disabled={isCompleting}
            >
              {isCompleting ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={styles.completeBtnText}>Confirm Payment & Complete Job</Text>
              )}
            </TouchableOpacity>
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
      backgroundColor: colors.surface,
    },
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    tabBar: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingHorizontal: Spacing.md,
    },
    tabItem: {
      flex: 1,
      paddingVertical: 12,
      alignItems: 'center',
      borderBottomWidth: 2,
      borderBottomColor: 'transparent',
    },
    tabItemActive: {
      borderBottomColor: colors.primary,
    },
    tabText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    tabTextActive: {
      color: colors.primary,
      fontWeight: '700',
    },
    listContainer: {
      padding: Spacing.md,
      paddingBottom: Spacing.xl,
    },
    jobCard: {
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.lg,
      padding: Spacing.md,
      marginBottom: Spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    cardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: Spacing.xs,
    },
    jobId: {
      fontSize: 11,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    customerName: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
      marginTop: 2,
    },
    serviceTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.primary,
      marginVertical: 4,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 3,
    },
    metaText: {
      fontSize: 12,
      color: colors.textSecondary,
      flexShrink: 1,
    },
    footerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: Spacing.md,
      paddingTop: Spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.divider,
    },
    earningsLabel: {
      fontSize: 10,
      color: colors.textSecondary,
      textTransform: 'uppercase',
    },
    earningsValue: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.success,
    },
    completeBtn: {
      backgroundColor: colors.success,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: BorderRadius.sm,
      gap: 6,
    },
    completeBtnText: {
      color: '#FFFFFF',
      fontSize: 12,
      fontWeight: '700',
    },
    ratedPill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.successLight,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: BorderRadius.full,
      gap: 4,
    },
    ratedText: {
      fontSize: 11,
      fontWeight: '700',
      color: isDark ? '#6EE7B7' : '#15803D',
    },
    verifiedPhoneTag: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      backgroundColor: colors.successLight,
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: BorderRadius.xs,
      marginLeft: 6,
    },
    verifiedPhoneTagText: {
      fontSize: 10,
      fontWeight: '700',
      color: isDark ? '#6EE7B7' : '#15803D',
    },
    quickActionRow: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 10,
    },
    quickChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: BorderRadius.full,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
    },
    quickChipText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.text,
    },
    partsBox: {
      marginTop: 10,
      padding: 10,
      borderRadius: BorderRadius.sm,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 4,
    },
    partsBoxTitle: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.textSecondary,
      textTransform: 'uppercase',
    },
    partLine: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    partLineName: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.text,
    },
    partLineStatus: {
      fontSize: 11,
      fontWeight: '800',
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      justifyContent: 'flex-end',
    },
    modalCard: {
      borderTopLeftRadius: BorderRadius.xl,
      borderTopRightRadius: BorderRadius.xl,
      padding: Spacing.lg,
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 6,
    },
    modalTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.text,
    },
    modalSub: {
      fontSize: 12,
      color: colors.textSecondary,
      marginBottom: 12,
    },
    modalInput: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: BorderRadius.md,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 14,
      color: colors.text,
      backgroundColor: colors.background,
    },
    photoPickerBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 10,
      padding: 10,
      borderRadius: BorderRadius.md,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.primary,
      backgroundColor: colors.primaryLight,
    },
    photoPickerText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.primary,
    },
    previewImage: {
      width: '100%',
      height: 120,
      borderRadius: BorderRadius.md,
      marginTop: 8,
    },
  });

