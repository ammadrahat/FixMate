import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { Spacing, BorderRadius, Shadows, ColorsType } from '@/constants/Theme';
import { SwipeableActionRow } from '@/components/SwipeableActionRow';
import { useTheme } from '@/context/ThemeContext';
import { Header } from '@/components/Header';
import { EmptyState } from '@/components/EmptyState';
import { StatusBadge } from '@/components/StatusBadge';
import { DropdownSelect } from '@/components/DropdownSelect';
import { getBookingDateOptions } from '@/constants/BookingDates';
import { useAuth } from '@/context/AuthContext';
import { useSyncedOrders, SyncStatusBadge } from '@/context/SyncContext';
import { JobChatModal } from '@/components/JobChatModal';
import { supabase } from '@/lib/supabase';
import { JobOrder, JobBid, JobPartsRequest } from '@/types';


type TabKey = 'active' | 'postponed' | 'completed' | 'cancelled';

const SEED_ORDERS: JobOrder[] = [
  {
    id: 'ord-101',
    customer_id: 'cust-1',
    service_title: 'Bathroom Leakage & Angle Valve Repair',
    category: 'Plumbing',
    status: 'in_progress',
    provider_name: 'Usman Ghani (Plumber)',
    scheduled_date: 'Today, 2:30 PM',
    address: 'House # 18-A, Street 4, Sector F-11/2',
    city: 'Islamabad',
    amount: 1200,
    created_at: '2026-10-09',
  },
  {
    id: 'ord-102',
    customer_id: 'cust-1',
    service_title: 'Ceiling Fan & LED Chandelier Installation',
    category: 'Electrical Work',
    status: 'completed',
    provider_name: 'Tariq Mehmood (Electrician)',
    scheduled_date: 'Yesterday, 11:00 AM',
    address: 'Flat 304, Clifton Pearl, Block 5, Clifton',
    city: 'Karachi',
    amount: 1800,
    created_at: '2026-10-08',
  },
];

const PRESET_DATE_SUGGESTIONS = [
  'Tomorrow, 10:00 AM',
  'Tomorrow, 3:00 PM',
  'This Weekend, 11:00 AM',
  'Next Monday, 2:00 PM',
];

export default function CustomerOrdersScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const router = useRouter();
  const { user, profile, isMockMode } = useAuth();
  const currentCustomerId = user?.id || profile?.id;
  const {
    orders: syncedOrders,
    cancelOrder,
    postponeOrder,
    createOrder,
    refreshOrders,
    isLoading,
  } = useSyncedOrders(currentCustomerId);

  const [activeTab, setActiveTab] = useState<TabKey>('active');
  const [bidsByOrder, setBidsByOrder] = useState<Record<string, JobBid[]>>({});
  const [partsByOrder, setPartsByOrder] = useState<Record<string, JobPartsRequest[]>>({});
  const [chatOrder, setChatOrder] = useState<JobOrder | null>(null);
  const [bidsModalOrder, setBidsModalOrder] = useState<JobOrder | null>(null);
  const [reviewOrder, setReviewOrder] = useState<JobOrder | null>(null);
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewComment, setReviewComment] = useState<string>('');
  const [warrantyOrder, setWarrantyOrder] = useState<JobOrder | null>(null);
  const [warrantyReason, setWarrantyReason] = useState<string>('');

  // Postpone modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<JobOrder | null>(null);
  const [newDateInput, setNewDateInput] = useState('');
  const [postponeReason, setPostponeReason] = useState('');
  const [isSubmittingPostpone, setIsSubmittingPostpone] = useState(false);

  // Only seed demo orders in local mock preview mode
  const seedingAttempted = useRef(false);

  useEffect(() => {
    if (isMockMode && !isLoading && syncedOrders.length === 0 && !seedingAttempted.current) {
      seedingAttempted.current = true;
      (async () => {
        try {
          for (const seed of SEED_ORDERS) {
            await createOrder({ ...seed, customer_id: currentCustomerId || seed.customer_id });
          }
        } catch (err) {
          console.warn('Error injecting seed orders:', err);
        }
      })();
    }
  }, [isMockMode, isLoading, syncedOrders.length, createOrder, currentCustomerId]);

  useEffect(() => {
    if (!currentCustomerId || syncedOrders.length === 0) return;
    const orderIds = syncedOrders.map((o) => o.id).filter((id) => id.length > 20);
    if (orderIds.length === 0) return;

    (async () => {
      try {
        const [{ data: bids }, { data: parts }] = await Promise.all([
          supabase.from('job_bids').select('*').in('order_id', orderIds),
          supabase.from('job_parts_requests').select('*').in('order_id', orderIds),
        ]);
        if (bids) {
          const grouped: Record<string, JobBid[]> = {};
          (bids as JobBid[]).forEach((b) => {
            grouped[b.order_id] = [...(grouped[b.order_id] || []), b];
          });
          setBidsByOrder(grouped);
        }
        if (parts) {
          const groupedParts: Record<string, JobPartsRequest[]> = {};
          (parts as JobPartsRequest[]).forEach((p) => {
            groupedParts[p.order_id] = [...(groupedParts[p.order_id] || []), p];
          });
          setPartsByOrder(groupedParts);
        }
      } catch {
        // Non-fatal in offline mode
      }
    })();
  }, [currentCustomerId, syncedOrders]);

  const handleAcceptBid = async (bid: JobBid) => {
    try {
      const { data, error } = await supabase.rpc('accept_job_bid', { p_bid_id: bid.id });
      if (error || data?.success === false) {
        Alert.alert('Bid Error', error?.message || data?.error || 'Could not accept bid.');
        return;
      }
      setBidsModalOrder(null);
      await refreshOrders();
      Alert.alert('Bid Accepted!', `${bid.provider_name} is assigned at Rs. ${bid.bid_amount.toLocaleString()}.`);
    } catch {
      Alert.alert('Error', 'Failed to accept bid.');
    }
  };

  const handleRespondParts = async (reqId: string, decision: 'approved' | 'rejected') => {
    try {
      const { data, error } = await supabase.rpc('respond_parts_request', {
        p_request_id: reqId,
        p_decision: decision,
      });
      if (error || data?.success === false) {
        Alert.alert('Error', error?.message || data?.error || 'Failed to update parts request.');
        return;
      }
      await refreshOrders();
      Alert.alert(
        decision === 'approved' ? 'Part Approved' : 'Part Rejected',
        decision === 'approved'
          ? 'The approved spare-part cost has been added to your order total.'
          : 'You rejected this spare-part quote.'
      );
    } catch {
      Alert.alert('Error', 'Unable to respond right now.');
    }
  };

  const handleSubmitReview = async () => {
    if (!reviewOrder) return;
    try {
      const { data, error } = await supabase.rpc('submit_job_review', {
        p_order_id: reviewOrder.id,
        p_rating: reviewRating,
        p_comment: reviewComment.trim() || null,
      });
      if (error || data?.success === false) {
        Alert.alert('Review Error', error?.message || data?.error || 'Could not submit review.');
        return;
      }
      setReviewOrder(null);
      setReviewComment('');
      await refreshOrders();
      Alert.alert('Thank You!', 'Your rating has been saved and updated on the Ustad’s profile.');
    } catch {
      Alert.alert('Error', 'Failed to submit review.');
    }
  };

  const handleSubmitWarrantyClaim = async () => {
    if (!warrantyOrder || !warrantyReason.trim()) {
      Alert.alert('Required', 'Please describe the recurring issue for your 15-day warranty claim.');
      return;
    }
    try {
      const { error } = await supabase.from('warranty_claims').insert([
        {
          order_id: warrantyOrder.id,
          customer_id: currentCustomerId,
          provider_id: warrantyOrder.provider_id || null,
          reason: warrantyReason.trim(),
        },
      ]);
      if (error) {
        Alert.alert('Claim Error', error.message);
        return;
      }
      setWarrantyOrder(null);
      setWarrantyReason('');
      Alert.alert('Warranty Claim Filed', 'Your 15-day free rework request has been logged.');
    } catch {
      Alert.alert('Error', 'Unable to file warranty claim.');
    }
  };

  const orders = syncedOrders;

  const filteredOrders = orders.filter((o) => {
    if (activeTab === 'active') {
      return o.status === 'pending' || o.status === 'in_progress' || o.status === 'accepted';
    }
    if (activeTab === 'postponed') {
      return o.status === 'postponed';
    }
    if (activeTab === 'completed') {
      return o.status === 'completed';
    }
    if (activeTab === 'cancelled') {
      return o.status === 'cancelled';
    }
    return false;
  });

  // Tab counts
  const activeCount = orders.filter(
    (o) => o.status === 'pending' || o.status === 'in_progress' || o.status === 'accepted'
  ).length;
  const postponedCount = orders.filter((o) => o.status === 'postponed').length;
  const completedCount = orders.filter((o) => o.status === 'completed').length;
  const cancelledCount = orders.filter((o) => o.status === 'cancelled').length;

  const tabs: { key: TabKey; label: string; count: number }[] = [
    { key: 'active', label: 'Active', count: activeCount },
    { key: 'postponed', label: 'Postponed', count: postponedCount },
    { key: 'completed', label: 'Completed', count: completedCount },
    { key: 'cancelled', label: 'Cancelled', count: cancelledCount },
  ];

  const handleCancelOrder = (orderId: string) => {
    Alert.alert(
      'Cancel Booking',
      'Are you sure you want to cancel this service request? This will notify the service provider.',
      [
        { text: 'Keep Booking', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            try {
              await cancelOrder(orderId, 'Cancelled by customer');
              Alert.alert('Booking Cancelled', 'Your service request has been cancelled.');
            } catch {
              Alert.alert('Error', 'Unable to cancel this booking. Please try again.');
            }
          },
        },
      ]
    );
  };

  const handleOpenPostponeModal = (order: JobOrder) => {
    setSelectedOrder(order);
    setNewDateInput('');
    setPostponeReason('');
    setModalVisible(true);
  };

  const handleClosePostponeModal = () => {
    setModalVisible(false);
    setSelectedOrder(null);
    setNewDateInput('');
    setPostponeReason('');
    setIsSubmittingPostpone(false);
  };

  const handleConfirmPostpone = async () => {
    if (!selectedOrder) return;
    const trimmedDate = newDateInput.trim();
    if (!trimmedDate) {
      Alert.alert('New Date Required', 'Please enter or pick a preferred date and time.');
      return;
    }

    try {
      setIsSubmittingPostpone(true);
      const reason = postponeReason.trim() || undefined;
      await postponeOrder(selectedOrder.id, trimmedDate, reason);
      handleClosePostponeModal();
      Alert.alert(
        'Request Rescheduled',
        `Your booking has been postponed to "${trimmedDate}". Changes will sync automatically.`
      );
    } catch {
      Alert.alert('Error', 'Failed to reschedule order. Please try again.');
    } finally {
      setIsSubmittingPostpone(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header title="My Orders" subtitle="Track your service requests and past jobs" />

      {/* Sync Status Badge if offline or sync pending */}
      <View style={styles.syncContainer}>
        <SyncStatusBadge />
      </View>

      <View style={styles.container}>
        {/* Filter Tabs */}
        <View style={styles.tabBar}>
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.tabItem, isActive && styles.tabItemActive]}
                onPress={() => setActiveTab(tab.key)}
                activeOpacity={0.7}
              >
                <View style={styles.tabContentRow}>
                  <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
                    {tab.label}
                  </Text>
                  {tab.count > 0 && (
                    <View
                      style={[
                        styles.countBadge,
                        isActive && styles.countBadgeActive,
                        tab.key === 'postponed' && styles.countBadgeWarning,
                      ]}
                    >
                      <Text
                        style={[
                          styles.countText,
                          isActive && styles.countTextActive,
                          tab.key === 'postponed' && styles.countTextWarning,
                        ]}
                      >
                        {tab.count}
                      </Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <ScrollView
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
        >
          {filteredOrders.length === 0 ? (
            <EmptyState
              icon={
                activeTab === 'active'
                  ? 'receipt-outline'
                  : activeTab === 'postponed'
                  ? 'calendar-outline'
                  : activeTab === 'completed'
                  ? 'checkmark-done-circle-outline'
                  : 'close-circle-outline'
              }
              title={
                activeTab === 'active'
                  ? 'No Active Orders'
                  : activeTab === 'postponed'
                  ? 'No Postponed Orders'
                  : activeTab === 'completed'
                  ? 'No Completed Orders'
                  : 'No Cancelled Orders'
              }
              description={
                activeTab === 'active'
                  ? 'You do not have any ongoing service bookings right now. Book a trusted home pro today!'
                  : activeTab === 'postponed'
                  ? 'You have not postponed any orders. Rescheduled requests will be displayed here.'
                  : activeTab === 'completed'
                  ? 'When your service requests are finished, you will find their receipts and ratings here.'
                  : 'You have no cancelled service bookings on record.'
              }
              actionTitle="Book a Service"
              onActionPress={() => router.push('/(customer)/services')}
            />
          ) : (
            filteredOrders.map((order, idx) => {
              const isPostponed = order.status === 'postponed';
              const isActiveOrder =
                order.status === 'pending' ||
                order.status === 'in_progress' ||
                order.status === 'accepted';
              const isPastOrder =
                order.status === 'completed' || order.status === 'cancelled';

              return (
                <Animated.View
                  key={order.id}
                  entering={FadeInDown.delay(Math.min(idx, 8) * 35).springify().damping(18)}
                  layout={LinearTransition.springify().damping(18)}
                  style={{ marginBottom: Spacing.md }}
                >
                  <SwipeableActionRow
                    enabled={isActiveOrder || isPostponed}
                    leftAction={
                      isActiveOrder
                        ? {
                            label: 'Chat',
                            icon: 'chatbubble-ellipses-outline',
                            color: colors.primary,
                            onTrigger: () => setChatOrder(order),
                          }
                        : undefined
                    }
                    rightAction={{
                      label: isPostponed ? 'Reschedule' : 'Postpone',
                      icon: 'calendar-outline',
                      color: colors.warning,
                      onTrigger: () => handleOpenPostponeModal(order),
                    }}
                  >
                    <View
                      style={[
                        styles.orderCard,
                        isPostponed && styles.orderCardPostponed,
                        Shadows.card,
                        { marginBottom: 0 },
                      ]}
                    >
                  <View style={styles.cardHeader}>
                    <View style={styles.orderIdBox}>
                      <Text style={styles.orderIdText}>#{order.id}</Text>
                      <Text style={styles.orderCategory}>{order.category}</Text>
                    </View>
                    <StatusBadge status={order.status} />
                  </View>

                  <Text style={styles.serviceTitle}>{order.service_title}</Text>

                  {/* Scheduled Date */}
                  <View style={styles.detailRow}>
                    <Ionicons
                      name="calendar-outline"
                      size={15}
                      color={isPostponed ? colors.warning : colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.detailText,
                        isPostponed && styles.detailTextPostponed,
                      ]}
                    >
                      {order.scheduled_date}
                    </Text>
                    {isPostponed && (
                      <View style={styles.rescheduledTag}>
                        <Text style={styles.rescheduledTagText}>Postponed</Text>
                      </View>
                    )}
                  </View>

                  {/* Address */}
                  <View style={styles.detailRow}>
                    <Ionicons name="location-outline" size={15} color={colors.textSecondary} />
                    <Text style={styles.detailText}>
                      {order.address}, {order.city}
                    </Text>
                  </View>

                  {/* Customer Phone & Verification */}
                  {order.customer_phone ? (
                    <View style={styles.detailRow}>
                      <Ionicons name="call-outline" size={15} color={colors.textSecondary} />
                      <Text style={styles.detailText}>{order.customer_phone}</Text>
                      {order.customer_phone_verified && (
                        <View style={styles.verifiedPhoneTag}>
                          <Ionicons name="shield-checkmark" size={10} color={isDark ? '#6EE7B7' : '#15803D'} />
                          <Text style={styles.verifiedPhoneTagText}>Verified</Text>
                        </View>
                      )}
                    </View>
                  ) : null}

                  {/* Assigned Pro */}
                  {order.provider_name && (
                    <View style={styles.detailRow}>
                      <Ionicons name="person-outline" size={15} color={colors.textSecondary} />
                      <Text style={styles.detailText}>Assigned Pro: {order.provider_name}</Text>
                    </View>
                  )}

                  {/* 5-Step Progress Stepper */}
                  {order.status !== 'cancelled' && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8, marginBottom: 6, gap: 4 }}>
                      {(['pending', 'accepted', 'in_progress', 'completed'] as const).map((step, idx) => {
                        const orderIdx =
                          order.status === 'pending' || order.status === 'postponed'
                            ? 0
                            : order.status === 'accepted'
                            ? 1
                            : order.status === 'in_progress'
                            ? 2
                            : 3;
                        const reached = idx <= orderIdx;
                        return (
                          <View
                            key={step}
                            style={{
                              flex: 1,
                              height: 4,
                              borderRadius: 2,
                              backgroundColor: reached ? colors.primary : colors.border,
                            }}
                          />
                        );
                      })}
                    </View>
                  )}

                  {/* Start OTP Banner */}
                  {order.status === 'accepted' && order.start_otp && (
                    <View
                      style={{
                        backgroundColor: isDark ? '#1E3A8A' : '#EFF6FF',
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: BorderRadius.sm,
                        marginBottom: 6,
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: isDark ? '#BFDBFE' : '#1E40AF' }}>
                        Doorstep Start OTP
                      </Text>
                      <Text style={{ fontSize: 15, fontWeight: '900', letterSpacing: 2, color: isDark ? '#FFFFFF' : '#1D4ED8' }}>
                        {order.start_otp}
                      </Text>
                    </View>
                  )}

                  {/* Incoming Bids Banner */}
                  {order.status === 'pending' && (bidsByOrder[order.id]?.length || 0) > 0 && (
                    <TouchableOpacity
                      onPress={() => setBidsModalOrder(order)}
                      style={{
                        backgroundColor: isDark ? '#3B0764' : '#EEF2FF',
                        padding: 10,
                        borderRadius: BorderRadius.sm,
                        marginBottom: 6,
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '800', color: colors.primary }}>
                        {bidsByOrder[order.id].length} Ustad Bid(s) Received — Tap to Compare
                      </Text>
                      <Ionicons name="chevron-forward" size={16} color={colors.primary} />
                    </TouchableOpacity>
                  )}

                  {/* Pending Spare-Parts Approval */}
                  {(partsByOrder[order.id] || [])
                    .filter((p) => p.status === 'pending')
                    .map((part) => (
                      <View
                        key={part.id}
                        style={{
                          backgroundColor: colors.warningLight,
                          padding: 10,
                          borderRadius: BorderRadius.sm,
                          marginBottom: 6,
                          gap: 6,
                        }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '800', color: colors.text }}>
                          Spare Part Quote: {part.part_name} (+Rs. {Number(part.estimated_cost).toLocaleString()})
                        </Text>
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                          <TouchableOpacity
                            onPress={() => handleRespondParts(part.id, 'approved')}
                            style={{ backgroundColor: colors.success, paddingHorizontal: 12, paddingVertical: 5, borderRadius: BorderRadius.sm }}
                          >
                            <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '800' }}>Approve</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => handleRespondParts(part.id, 'rejected')}
                            style={{ backgroundColor: colors.danger, paddingHorizontal: 12, paddingVertical: 5, borderRadius: BorderRadius.sm }}
                          >
                            <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '800' }}>Reject</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ))}


                  {/* Card Footer with Amount & Actions */}
                  <View style={styles.cardFooter}>
                    <View>
                      <Text style={styles.amountLabel}>Total Amount</Text>
                      <Text style={styles.amountValue}>Rs. {order.amount.toLocaleString()}</Text>
                    </View>

                    <View style={styles.actionsRow}>
                      {/* Active Order Actions: Chat + Cancel + Postpone */}
                      {isActiveOrder && (
                        <>
                          {order.provider_id && (
                            <TouchableOpacity
                              style={[styles.postponeBtn, { borderColor: colors.primary }]}
                              onPress={() => setChatOrder(order)}
                              activeOpacity={0.7}
                            >
                              <Ionicons name="chatbubbles-outline" size={15} color={colors.primary} />
                              <Text style={[styles.postponeBtnText, { color: colors.primary }]}>Chat</Text>
                            </TouchableOpacity>
                          )}
                          <TouchableOpacity
                            style={styles.cancelBtn}
                            onPress={() => handleCancelOrder(order.id)}
                            activeOpacity={0.7}
                          >
                            <Ionicons name="close-outline" size={15} color={colors.danger} />
                            <Text style={styles.cancelBtnText}>Cancel</Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={styles.postponeBtn}
                            onPress={() => handleOpenPostponeModal(order)}
                            activeOpacity={0.7}
                          >
                            <Ionicons name="calendar-outline" size={15} color={colors.warning} />
                            <Text style={styles.postponeBtnText}>Postpone</Text>
                          </TouchableOpacity>
                        </>
                      )}

                      {/* Postponed Order Actions: Cancel + Reschedule */}
                      {isPostponed && (
                        <>
                          <TouchableOpacity
                            style={styles.cancelBtn}
                            onPress={() => handleCancelOrder(order.id)}
                            activeOpacity={0.7}
                          >
                            <Ionicons name="close-outline" size={15} color={colors.danger} />
                            <Text style={styles.cancelBtnText}>Cancel</Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={styles.postponeBtn}
                            onPress={() => handleOpenPostponeModal(order)}
                            activeOpacity={0.7}
                          >
                            <Ionicons name="time-outline" size={15} color={colors.warning} />
                            <Text style={styles.postponeBtnText}>Reschedule</Text>
                          </TouchableOpacity>
                        </>
                      )}

                      {/* Completed / Cancelled Actions: Rate + 15-Day Warranty + Book Again */}
                      {isPastOrder && (
                        <>
                          {order.status === 'completed' && !order.customer_rating && order.provider_id && (
                            <TouchableOpacity
                              style={[styles.postponeBtn, { borderColor: colors.warning }]}
                              onPress={() => {
                                setReviewRating(5);
                                setReviewComment('');
                                setReviewOrder(order);
                              }}
                              activeOpacity={0.8}
                            >
                              <Ionicons name="star" size={14} color={colors.warning} />
                              <Text style={[styles.postponeBtnText, { color: colors.warning }]}>Rate</Text>
                            </TouchableOpacity>
                          )}
                          {order.status === 'completed' && (
                            <TouchableOpacity
                              style={[styles.postponeBtn, { borderColor: colors.success }]}
                              onPress={() => {
                                setWarrantyReason('');
                                setWarrantyOrder(order);
                              }}
                              activeOpacity={0.8}
                            >
                              <Ionicons name="shield-checkmark-outline" size={14} color={colors.success} />
                              <Text style={[styles.postponeBtnText, { color: colors.success }]}>15d Warranty</Text>
                            </TouchableOpacity>
                          )}
                          <TouchableOpacity
                            style={styles.reorderBtn}
                            onPress={() => router.push('/(customer)/services')}
                            activeOpacity={0.8}
                          >
                            <Ionicons name="refresh-outline" size={14} color="#FFFFFF" />
                            <Text style={styles.reorderBtnText}>Book Again</Text>
                          </TouchableOpacity>
                        </>
                      )}
                    </View>
                  </View>
                    </View>
                  </SwipeableActionRow>
                </Animated.View>
              );
            })
          )}
        </ScrollView>
      </View>

      {/* Postpone / Reschedule Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={handleClosePostponeModal}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={[styles.modalCard, Shadows.modal]}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderTitleBox}>
                <Ionicons name="calendar-outline" size={20} color={colors.warning} />
                <Text style={styles.modalTitle}>
                  {selectedOrder?.status === 'postponed'
                    ? 'Reschedule Booking'
                    : 'Postpone Service Booking'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={handleClosePostponeModal}
                style={styles.modalCloseIcon}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Selected Order Summary */}
            {selectedOrder && (
              <View style={styles.modalOrderSummary}>
                <Text style={styles.modalOrderTitle} numberOfLines={1}>
                  {selectedOrder.service_title}
                </Text>
                <View style={styles.modalDetailRow}>
                  <Ionicons name="time-outline" size={14} color={colors.textSecondary} />
                  <Text style={styles.modalDetailText}>
                    Current: {selectedOrder.scheduled_date}
                  </Text>
                </View>
              </View>
            )}

            {/* Drag Down Menu for New Rescheduled Date */}
            <DropdownSelect
              label="New Preferred Date & Time"
              required
              value={newDateInput}
              onSelect={setNewDateInput}
              options={getBookingDateOptions().map((d) => ({
                id: d.id,
                label: d.label,
                badge: d.badge,
              }))}
              placeholder="Select new date from drag down menu..."
              icon="calendar-outline"
              allowCustomInput
              customInputPlaceholder="Type custom date & time (e.g. Next Tuesday 3:00 PM)..."
            />

            {/* Quick Suggestion Chips */}
            <Text style={styles.modalLabel}>Quick Suggestion Shortcuts</Text>
            <View style={styles.chipRow}>
              {PRESET_DATE_SUGGESTIONS.map((suggestion) => (
                <TouchableOpacity
                  key={suggestion}
                  style={[
                    styles.chip,
                    newDateInput === suggestion && styles.chipActive,
                  ]}
                  onPress={() => setNewDateInput(suggestion)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.chipText,
                      newDateInput === suggestion && styles.chipTextActive,
                    ]}
                  >
                    {suggestion}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>


            {/* Optional Reason Input */}
            <Text style={styles.modalLabel}>Reason for Postponing (Optional)</Text>
            <View style={[styles.inputContainer, styles.reasonContainer]}>
              <Ionicons
                name="chatbox-outline"
                size={18}
                color={colors.textSecondary}
                style={[styles.inputIcon, { marginTop: 10 }]}
              />
              <TextInput
                style={[styles.textInput, styles.reasonInput]}
                placeholder="e.g., Family emergency, out of town, plumber unavailable"
                placeholderTextColor={colors.textMuted}
                value={postponeReason}
                onChangeText={setPostponeReason}
                multiline
                numberOfLines={2}
              />
            </View>

            {/* Modal Buttons */}
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={handleClosePostponeModal}
                disabled={isSubmittingPostpone}
                activeOpacity={0.7}
              >
                <Text style={styles.modalCancelBtnText}>Dismiss</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.modalConfirmBtn,
                  !newDateInput.trim() && styles.modalConfirmBtnDisabled,
                ]}
                onPress={handleConfirmPostpone}
                disabled={isSubmittingPostpone || !newDateInput.trim()}
                activeOpacity={0.8}
              >
                {isSubmittingPostpone ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle-outline" size={16} color="#FFFFFF" />
                    <Text style={styles.modalConfirmBtnText}>
                      {selectedOrder?.status === 'postponed'
                        ? 'Confirm Reschedule'
                        : 'Confirm Postpone'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Realtime Order Chat Modal */}
      {chatOrder && (
        <JobChatModal
          visible={Boolean(chatOrder)}
          onClose={() => setChatOrder(null)}
          orderId={chatOrder.id}
          orderTitle={chatOrder.service_title}
          currentUserId={currentCustomerId || 'cust-1'}
          currentUserName={profile?.full_name || 'Customer'}
          currentUserRole="customer"
          peerName={chatOrder.provider_name || 'FixMate Ustad'}
          peerPhone={chatOrder.customer_phone}
        />
      )}

      {/* Compare & Accept Bids Modal */}
      <Modal
        visible={Boolean(bidsModalOrder)}
        transparent
        animationType="slide"
        onRequestClose={() => setBidsModalOrder(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Compare Ustad Bids</Text>
              <TouchableOpacity onPress={() => setBidsModalOrder(null)}>
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 340 }}>
              {(bidsModalOrder ? bidsByOrder[bidsModalOrder.id] || [] : []).map((bid) => (
                <View
                  key={bid.id}
                  style={{
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: BorderRadius.md,
                    padding: 12,
                    marginBottom: 10,
                    gap: 4,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontWeight: '800', color: colors.text }}>{bid.provider_name}</Text>
                    <Text style={{ fontWeight: '800', color: colors.success }}>
                      Rs. {Number(bid.bid_amount).toLocaleString()}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                    ETA: {bid.eta_minutes} mins {bid.note ? `• ${bid.note}` : ''}
                  </Text>
                  <TouchableOpacity
                    onPress={() => handleAcceptBid(bid)}
                    style={{
                      marginTop: 6,
                      backgroundColor: colors.primary,
                      paddingVertical: 8,
                      borderRadius: BorderRadius.sm,
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 12 }}>Accept This Bid</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Post-Job Rating & Review Modal */}
      <Modal
        visible={Boolean(reviewOrder)}
        transparent
        animationType="fade"
        onRequestClose={() => setReviewOrder(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Rate Your Ustad</Text>
              <TouchableOpacity onPress={() => setReviewOrder(null)}>
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, marginVertical: 12 }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity key={star} onPress={() => setReviewRating(star)}>
                  <Ionicons
                    name={star <= reviewRating ? 'star' : 'star-outline'}
                    size={32}
                    color={colors.warning}
                  />
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={[styles.textInput, styles.reasonInput, { borderWidth: 1, borderColor: colors.border, borderRadius: BorderRadius.md, padding: 10 }]}
              placeholder="Share feedback on punctuality, cleanliness & pricing..."
              placeholderTextColor={colors.textMuted}
              value={reviewComment}
              onChangeText={setReviewComment}
              multiline
            />
            <TouchableOpacity
              onPress={handleSubmitReview}
              style={[styles.modalConfirmBtn, { marginTop: 12 }]}
            >
              <Text style={styles.modalConfirmBtnText}>Submit Review</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* 15-Day Warranty Rework Claim Modal */}
      <Modal
        visible={Boolean(warrantyOrder)}
        transparent
        animationType="fade"
        onRequestClose={() => setWarrantyOrder(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>15-Day Free Warranty Vault</Text>
              <TouchableOpacity onPress={() => setWarrantyOrder(null)}>
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>
            <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 10 }}>
              If the same fault recurs within 15 days of completion, file a free rework claim below.
            </Text>
            <TextInput
              style={[styles.textInput, styles.reasonInput, { borderWidth: 1, borderColor: colors.border, borderRadius: BorderRadius.md, padding: 10 }]}
              placeholder="Describe what recurred..."
              placeholderTextColor={colors.textMuted}
              value={warrantyReason}
              onChangeText={setWarrantyReason}
              multiline
            />
            <TouchableOpacity
              onPress={handleSubmitWarrantyClaim}
              style={[styles.modalConfirmBtn, { marginTop: 12, backgroundColor: colors.success }]}
            >
              <Text style={styles.modalConfirmBtnText}>File Free Rework Claim</Text>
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
    syncContainer: {
      paddingHorizontal: Spacing.md,
      paddingTop: 4,
      backgroundColor: colors.surface,
    },
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    tabBar: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
      paddingHorizontal: Spacing.sm,
      paddingVertical: 2,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    tabItem: {
      flex: 1,
      paddingVertical: 10,
      alignItems: 'center',
      justifyContent: 'center',
      borderBottomWidth: 2,
      borderBottomColor: 'transparent',
    },
    tabItemActive: {
      borderBottomColor: colors.primary,
    },
    tabContentRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    tabText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    tabTextActive: {
      color: colors.primary,
      fontWeight: '700',
    },
    countBadge: {
      backgroundColor: colors.divider,
      paddingHorizontal: 5,
      paddingVertical: 1,
      borderRadius: BorderRadius.full,
    },
    countBadgeActive: {
      backgroundColor: colors.primaryLight,
    },
    countBadgeWarning: {
      backgroundColor: colors.warningLight,
    },
    countText: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    countTextActive: {
      color: '#FFFFFF',
    },
    countTextWarning: {
      color: isDark ? '#FCD34D' : '#B45309',
    },
    listContainer: {
      padding: Spacing.md,
      paddingBottom: Spacing.xl,
    },
    orderCard: {
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.lg,
      padding: Spacing.md,
      marginBottom: Spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    orderCardPostponed: {
      borderColor: isDark ? '#9A3412' : '#FED7AA',
      backgroundColor: isDark ? '#1C1410' : '#FFFCF8',
    },
    cardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: Spacing.xs,
    },
    orderIdBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    orderIdText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.primary,
    },
    orderCategory: {
      fontSize: 11,
      color: colors.textSecondary,
      backgroundColor: colors.background,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: BorderRadius.xs,
    },
    serviceTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
      marginVertical: 4,
    },
    detailRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 4,
    },
    detailText: {
      fontSize: 12,
      color: colors.textSecondary,
      flexShrink: 1,
    },
    detailTextPostponed: {
      color: isDark ? '#FDBA74' : '#C2410C',
      fontWeight: '600',
    },
    rescheduledTag: {
      backgroundColor: colors.warningLight,
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: BorderRadius.xs,
      marginLeft: 4,
    },
    rescheduledTagText: {
      fontSize: 10,
      fontWeight: '700',
      color: isDark ? '#FCD34D' : '#C2410C',
    },
    cardFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: Spacing.md,
      paddingTop: Spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.divider,
    },
    amountLabel: {
      fontSize: 10,
      color: colors.textSecondary,
      textTransform: 'uppercase',
    },
    amountValue: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.text,
    },
    actionsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    cancelBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: BorderRadius.sm,
      borderWidth: 1,
      borderColor: colors.danger,
      backgroundColor: colors.dangerLight,
    },
    cancelBtnText: {
      fontSize: 12,
      fontWeight: '600',
      color: isDark ? '#FCA5A5' : colors.danger,
    },
    postponeBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: BorderRadius.sm,
      borderWidth: 1,
      borderColor: colors.warning,
      backgroundColor: colors.warningLight,
    },
    postponeBtnText: {
      fontSize: 12,
      fontWeight: '600',
      color: isDark ? '#FCD34D' : '#D97706',
    },
    reorderBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.primary,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: BorderRadius.sm,
    },
    reorderBtnText: {
      fontSize: 12,
      fontWeight: '600',
      color: '#FFFFFF',
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: colors.modalBackdrop,
      justifyContent: 'center',
      alignItems: 'center',
      padding: Spacing.md,
    },
    modalCard: {
      width: '100%',
      maxWidth: 420,
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.lg,
      padding: Spacing.lg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: Spacing.md,
    },
    modalHeaderTitleBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    modalTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.text,
    },
    modalCloseIcon: {
      padding: 4,
    },
    modalOrderSummary: {
      backgroundColor: colors.background,
      borderRadius: BorderRadius.sm,
      padding: Spacing.sm,
      marginBottom: Spacing.md,
      borderLeftWidth: 3,
      borderLeftColor: colors.warning,
    },
    modalOrderTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
    },
    modalDetailRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      marginTop: 4,
    },
    modalDetailText: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    modalLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.text,
      marginBottom: 6,
      marginTop: Spacing.xs,
    },
    requiredStar: {
      color: colors.danger,
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginBottom: Spacing.sm,
    },
    chip: {
      paddingHorizontal: 8,
      paddingVertical: 5,
      borderRadius: BorderRadius.full,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
    },
    chipActive: {
      backgroundColor: colors.warningLight,
      borderColor: colors.warning,
    },
    chipText: {
      fontSize: 11,
      color: colors.textSecondary,
      fontWeight: '500',
    },
    chipTextActive: {
      color: isDark ? '#FCD34D' : '#B45309',
      fontWeight: '700',
    },
    inputContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.inputBorder,
      borderRadius: BorderRadius.md,
      paddingHorizontal: Spacing.sm,
      backgroundColor: colors.inputBackground,
      marginBottom: Spacing.sm,
    },
    reasonContainer: {
      alignItems: 'flex-start',
    },
    inputIcon: {
      marginRight: 6,
    },
    textInput: {
      flex: 1,
      paddingVertical: 8,
      fontSize: 13,
      color: colors.text,
    },
    reasonInput: {
      minHeight: 52,
      textAlignVertical: 'top',
      paddingTop: 8,
    },
    modalActions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: 10,
      marginTop: Spacing.md,
    },
    modalCancelBtn: {
      paddingVertical: 10,
      paddingHorizontal: 16,
      borderRadius: BorderRadius.sm,
      backgroundColor: colors.divider,
    },
    modalCancelBtnText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    modalConfirmBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 10,
      paddingHorizontal: 16,
      borderRadius: BorderRadius.sm,
      backgroundColor: colors.warning,
    },
    modalConfirmBtnDisabled: {
      opacity: 0.5,
    },
    modalConfirmBtnText: {
      fontSize: 13,
      fontWeight: '700',
      color: '#FFFFFF',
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
  });

