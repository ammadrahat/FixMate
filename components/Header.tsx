import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Modal,
  ScrollView,
  Platform,
} from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { Spacing, BorderRadius, Shadows, Typography } from '@/constants/Theme';
import { useAuth } from '@/context/AuthContext';
import { useSyncedOrders } from '@/context/SyncContext';
import { useHaptics } from '@/hooks/useHaptics';

interface HeaderProps {
  title?: string;
  subtitle?: string;
  showRoleBadge?: boolean;
  onNotificationPress?: () => void;
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  time: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  route?: string;
}

export function Header({
  title = 'FixMate',
  subtitle,
  showRoleBadge = true,
  onNotificationPress,
}: HeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { profile, providerData, role, isMockMode, isRoot, isPhoneVerified } = useAuth();
  const { orders } = useSyncedOrders();
  const { colors, isDark, toggleMode, setMode, mode, typography } = useTheme();
  const { lightImpact } = useHaptics();

  const currentUserId = profile?.id || 'guest';
  const currentUserName = profile?.full_name || '';
  const currentRole = role || profile?.role || 'customer';
  const userCity = profile?.city || 'Lahore';
  const hasAddress = Boolean(profile?.address?.trim());

  const NOTIF_READ_KEY = `@fixmate_notifs_read_${currentUserId}`;
  const NOTIF_CLEARED_KEY = `@fixmate_notifs_cleared_${currentUserId}`;

  const [modalVisible, setModalVisible] = useState(false);
  const [themeModalVisible, setThemeModalVisible] = useState(false);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [clearedIds, setClearedIds] = useState<Set<string>>(new Set());

  // Load per-user read and cleared notifications
  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const [rawRead, rawCleared] = await Promise.all([
          AsyncStorage.getItem(NOTIF_READ_KEY),
          AsyncStorage.getItem(NOTIF_CLEARED_KEY),
        ]);
        if (!isMounted) return;
        if (rawRead) {
          const arr = JSON.parse(rawRead);
          if (Array.isArray(arr)) setReadIds(new Set(arr));
        } else {
          setReadIds(new Set());
        }
        if (rawCleared) {
          const arr = JSON.parse(rawCleared);
          if (Array.isArray(arr)) setClearedIds(new Set(arr));
        } else {
          setClearedIds(new Set());
        }
      } catch (err) {
        console.warn('Could not load notification state:', err);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [currentUserId]);

  // Generate personalized notifications strictly adjusted to logged in user
  const allNotifications = useMemo<NotificationItem[]>(() => {
    const list: NotificationItem[] = [];

    // 1. Role & User-specific Order Notifications
    if (orders && orders.length > 0) {
      if (currentRole === 'admin' || isRoot) {
        // Admin: Superuser overview
        const pendingOrders = orders.filter((o) => o.status === 'pending');
        const activeJobs = orders.filter((o) => o.status === 'in_progress');

        if (pendingOrders.length > 0) {
          list.push({
            id: `admin-lead-summary-${pendingOrders.length}`,
            title: `📋 ${pendingOrders.length} New Job Leads Across Pakistan`,
            message: `Latest: "${pendingOrders[0].service_title}" in ${pendingOrders[0].city} (Rs. ${pendingOrders[0].amount.toLocaleString()})`,
            time: 'Pipeline',
            icon: 'file-tray-full-outline',
            iconColor: colors.accent,
            route: '/(provider)/requests',
          });
        }
        if (activeJobs.length > 0) {
          list.push({
            id: `admin-active-summary-${activeJobs.length}`,
            title: `⚡ ${activeJobs.length} Jobs In Progress`,
            message: `Latest: "${activeJobs[0].service_title}" by ${activeJobs[0].provider_name || 'Technician'}`,
            time: 'Active',
            icon: 'construct-outline',
            iconColor: colors.primary,
            route: '/(provider)/jobs',
          });
        }
      } else if (currentRole === 'provider') {
        // Provider: ONLY jobs assigned to THIS provider
        const myAssignedJobs = orders.filter(
          (o) =>
            o.provider_id === currentUserId ||
            (currentUserId === 'mock-prov-1' && (o.provider_id === 'prov-1' || (!o.provider_id && o.status !== 'pending'))) ||
            (o.provider_name && currentUserName && o.provider_name.toLowerCase().includes(currentUserName.toLowerCase()))
        );

        myAssignedJobs.forEach((order) => {
          if (order.status === 'in_progress' || order.status === 'accepted') {
            list.push({
              id: `notif-prov-active-${order.id}`,
              title: `Active Job Scheduled`,
              message: `${order.service_title} for ${order.customer_name || 'Customer'} at ${order.address || order.city}`,
              time: order.scheduled_date || 'Today',
              icon: 'time-outline',
              iconColor: colors.primary,
              route: '/(provider)/jobs',
            });
          } else if (order.status === 'completed') {
            list.push({
              id: `notif-prov-done-${order.id}`,
              title: `Job Completed Successfully`,
              message: `You completed "${order.service_title}" for ${order.customer_name || 'Customer'}.`,
              time: 'Completed',
              icon: 'checkmark-circle-outline',
              iconColor: colors.success,
              route: '/(provider)/jobs',
            });
          }
        });

        // Provider: Trade-matching new leads in their city/trade
        const providerTrade = providerData?.trade?.toLowerCase();
        const relevantLeads = orders.filter((o) => {
          if (o.status !== 'pending') return false;
          if (o.provider_id && o.provider_id !== currentUserId) return false;
          if (providerTrade && !providerTrade.includes('all')) {
            const matchesTrade =
              o.category?.toLowerCase().includes(providerTrade) ||
              providerTrade.includes(o.category?.toLowerCase() || '') ||
              o.service_title?.toLowerCase().includes(providerTrade);
            return matchesTrade;
          }
          return true;
        });

        relevantLeads.slice(0, 3).forEach((lead) => {
          list.push({
            id: `notif-lead-${lead.id}`,
            title: `New ${lead.category || 'Trade'} Lead in ${lead.city || userCity}`,
            message: `${lead.service_title} — Rs. ${lead.amount.toLocaleString()} scheduled for ${lead.scheduled_date || 'Upcoming'}`,
            time: 'Available Lead',
            icon: 'flash-outline',
            iconColor: colors.accent,
            route: '/(provider)/requests',
          });
        });
      } else {
        // Customer: ONLY orders created by THIS customer!
        const myCustomerOrders = orders.filter((o) => {
          if (o.customer_id === currentUserId) return true;
          if (currentUserId === 'mock-cust-1' && o.customer_id === 'cust-1') return true;
          if (currentUserName && o.customer_name && o.customer_name.toLowerCase() === currentUserName.toLowerCase()) return true;
          return false;
        });

        myCustomerOrders.forEach((order) => {
          if (order.status === 'pending') {
            list.push({
              id: `notif-cust-pending-${order.id}`,
              title: `Booking Received — Matching Pro`,
              message: `Your booking for "${order.service_title}" in ${order.city} is confirmed. A verified technician is being assigned.`,
              time: order.scheduled_date || 'Pending',
              icon: 'receipt-outline',
              iconColor: colors.accent,
              route: '/(customer)/orders',
            });
          } else if (order.status === 'in_progress' || order.status === 'accepted') {
            list.push({
              id: `notif-cust-prog-${order.id}`,
              title: `Technician Assigned & Working`,
              message: `${order.provider_name || 'FixMate Pro'} has been assigned to your "${order.service_title}".`,
              time: order.scheduled_date || 'In Progress',
              icon: 'construct-outline',
              iconColor: colors.primary,
              route: '/(customer)/orders',
            });
          } else if (order.status === 'completed') {
            list.push({
              id: `notif-cust-done-${order.id}`,
              title: `Service Completed Successfully 🎉`,
              message: `Your service order for "${order.service_title}" has been completed.`,
              time: 'Completed',
              icon: 'checkmark-circle-outline',
              iconColor: colors.success,
              route: '/(customer)/orders',
            });
          } else if (order.status === 'cancelled') {
            list.push({
              id: `notif-cust-cancel-${order.id}`,
              title: `Booking Cancelled`,
              message: `Your booking for "${order.service_title}" was cancelled.`,
              time: 'Cancelled',
              icon: 'close-circle-outline',
              iconColor: colors.danger,
              route: '/(customer)/orders',
            });
          }
        });
      }
    }

    // 2. Personalized Account, Security & Profile Notifications
    if (isRoot || currentRole === 'admin') {
      list.push({
        id: 'admin-welcome-status',
        title: '⚡ Root Admin Active',
        message: 'Superuser mode: You can manage and delete any service ad directly from catalog or services tab.',
        time: 'Superuser',
        icon: 'shield-checkmark',
        iconColor: '#7E22CE',
        route: '/(provider)/my-services',
      });
    }

    // Phone verification required alert
    if (!isPhoneVerified) {
      list.push({
        id: `phone-verify-alert-${currentUserId}`,
        title: '📱 Phone Verification Required',
        message:
          currentRole === 'provider'
            ? 'Verify your trade business phone number with instant OTP to receive customer call notifications and job dispatch alerts.'
            : 'Verify your phone number with free instant OTP to receive technician updates and dispatch tracking.',
        time: 'Action Required',
        icon: 'shield-outline',
        iconColor: colors.warning,
        route: currentRole === 'provider' ? '/(provider)/profile' : '/(customer)/profile',
      });
    }

    // Address missing reminder for customer
    if (currentRole === 'customer' && !hasAddress) {
      list.push({
        id: `address-missing-alert-${currentUserId}`,
        title: '📍 Set Your Home/Office Address',
        message: `Add your delivery address in ${userCity} to enjoy 1-tap instant booking without retyping your location.`,
        time: 'Profile Tip',
        icon: 'location-outline',
        iconColor: colors.primary,
        route: '/(customer)/profile',
      });
    }

    // Provider offline warning
    if (currentRole === 'provider' && providerData && !providerData.is_available) {
      list.push({
        id: `provider-offline-alert-${currentUserId}`,
        title: '🟡 Status: Currently Offline',
        message: 'You are currently marked offline. Toggle status to "Available" on your Dashboard to receive incoming job requests.',
        time: 'Status Notice',
        icon: 'pause-circle-outline',
        iconColor: colors.warning,
        route: '/(provider)',
      });
    }

    // Personalized greeting
    if (currentRole === 'customer') {
      list.push({
        id: `welcome-cust-${currentUserId}`,
        title: `👋 Welcome, ${currentUserName || 'FixMate Customer'}!`,
        message: `Need home repairs or electrical work in ${userCity}? Verified technicians are ready for booking.`,
        time: 'Welcome',
        icon: 'sparkles-outline',
        iconColor: colors.primary,
        route: '/(customer)/services',
      });
    } else if (currentRole === 'provider') {
      list.push({
        id: `welcome-prov-${currentUserId}`,
        title: `🛠️ Pro Hub: ${currentUserName || 'FixMate Pro'}`,
        message: `Trade: ${providerData?.trade || 'Skilled Professional'} • Rating: ${providerData?.rating || 5.0} ⭐ • Completed: ${providerData?.completed_jobs || 0} jobs.`,
        time: 'Pro Status',
        icon: 'ribbon-outline',
        iconColor: colors.accent,
        route: '/(provider)',
      });
    }

    return list;
  }, [
    orders,
    currentRole,
    isRoot,
    currentUserId,
    currentUserName,
    userCity,
    hasAddress,
    isPhoneVerified,
    providerData,
    colors,
  ]);

  // Filter out cleared notifications for this user
  const notifications = useMemo(() => {
    return allNotifications.filter((n) => !clearedIds.has(n.id));
  }, [allNotifications, clearedIds]);

  const unreadCount = notifications.filter((n) => !readIds.has(n.id)).length;

  const handleOpenBell = useCallback(() => {
    lightImpact();
    if (onNotificationPress) {
      onNotificationPress();
    } else {
      setModalVisible(true);
    }
  }, [lightImpact, onNotificationPress]);

  const markAllRead = async () => {
    lightImpact();
    const all = new Set([...readIds, ...notifications.map((n) => n.id)]);
    setReadIds(all);
    try {
      await AsyncStorage.setItem(NOTIF_READ_KEY, JSON.stringify(Array.from(all)));
    } catch {}
  };

  const handleNotificationPress = async (item: NotificationItem) => {
    lightImpact();
    const updated = new Set([...readIds, item.id]);
    setReadIds(updated);
    try {
      await AsyncStorage.setItem(NOTIF_READ_KEY, JSON.stringify(Array.from(updated)));
    } catch {}
    setModalVisible(false);
    if (item.route) {
      router.push(item.route as any);
    }
  };

  const handleClearAll = async () => {
    lightImpact();
    const updated = new Set([...clearedIds, ...notifications.map((n) => n.id)]);
    setClearedIds(updated);
    try {
      await AsyncStorage.setItem(NOTIF_CLEARED_KEY, JSON.stringify(Array.from(updated)));
    } catch {}
  };

  const isCustomerPath = pathname?.includes('(customer)');
  const isProviderPath = pathname?.includes('(provider)');

  const handleThemeToggle = useCallback(async () => {
    lightImpact();
    await toggleMode();
    setThemeModalVisible(false);
  }, [lightImpact, toggleMode]);

  return (
    <View style={[styles.container, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
      {isMockMode && (
        <View style={[styles.mockBanner, { backgroundColor: colors.warningLight, borderColor: colors.warning }]}>
          <Ionicons name="information-circle-outline" size={16} color={colors.warning} />
          <Text style={[styles.mockBannerText, { color: colors.warning }]}>
            Local preview mode. Configure .env with Supabase keys for production.
          </Text>
        </View>
      )}

      {/* Root Admin Elevated Banner & Portal Switcher */}
      {isRoot && (
        <View style={[styles.rootBanner, { backgroundColor: '#FAF5FF', borderColor: '#E9D5FF' }]}>
          <View style={styles.rootLeft}>
            <Ionicons name="shield-checkmark" size={16} color="#7E22CE" />
            <Text style={styles.rootBannerText}>Root Superuser: Elevated Delete Privileges</Text>
          </View>
          <TouchableOpacity
            style={styles.rootSwitchBtn}
            onPress={() => {
              if (isProviderPath) {
                router.push('/(customer)');
              } else {
                router.push('/(provider)');
              }
            }}
            activeOpacity={0.7}
          >
            <Text style={styles.rootSwitchText}>
              {isProviderPath ? 'Customer Portal ➔' : 'Provider Hub ➔'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.headerRow}>
        <View style={styles.titleArea}>
          <View style={styles.brandRow}>
            <Text style={[styles.appName, typography.headlineMedium, { color: colors.primary }]}>FixMate</Text>
            {showRoleBadge && (
              <View
                style={[
                  styles.badge,
                  {
                    backgroundColor: isRoot
                      ? '#F3E8FF'
                      : role === 'provider'
                      ? colors.accentLight
                      : colors.successLight,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    typography.labelMedium,
                    {
                      color: isRoot
                        ? '#7E22CE'
                        : role === 'provider'
                        ? colors.accent
                        : colors.success,
                    },
                  ]}
                >
                  {isRoot ? '⚡ ROOT ADMIN' : role === 'provider' ? 'Provider' : 'Customer'}
                </Text>
              </View>
            )}
          </View>
          <Text style={[styles.subtitle, typography.bodyMedium, { color: colors.textSecondary }]}>
            {subtitle || (profile?.full_name ? `Welcome, ${profile.full_name}` : 'Home Services Marketplace')}
          </Text>
        </View>

        <View style={styles.actionsRow}>
          {/* Theme Toggle */}
          <TouchableOpacity
            style={[
              styles.actionButton,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
            onPress={() => {
              lightImpact();
              setThemeModalVisible(true);
            }}
            activeOpacity={0.7}
            accessibilityLabel="Theme settings"
          >
            <Ionicons name={isDark ? 'sunny-outline' : 'moon-outline'} size={22} color={colors.text} />
          </TouchableOpacity>

          {/* Notification Bell Button */}
          <TouchableOpacity
            style={[
              styles.bellButton,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
            onPress={handleOpenBell}
            activeOpacity={0.7}
            accessibilityLabel="Notifications"
          >
            <Ionicons name="notifications-outline" size={22} color={colors.text} />
            {unreadCount > 0 && (
              <View style={styles.badgeCountPill}>
                <Text style={styles.badgeCountText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Theme Modal */}
      <Modal
        visible={themeModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setThemeModalVisible(false)}
      >
        <View style={styles.themeModalBackdrop}>
          <View style={[styles.themeModalContent, { backgroundColor: colors.surface, borderTopLeftRadius: BorderRadius.xl, borderTopRightRadius: BorderRadius.xl }]}>
            <View style={[styles.themeModalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.themeModalTitle, typography.titleLarge, { color: colors.text }]}>Appearance</Text>
              <TouchableOpacity onPress={() => setThemeModalVisible(false)} style={styles.themeCloseBtn}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={styles.themeModalBody} showsVerticalScrollIndicator={false}>
              <View style={styles.themeOptionRow}>
                <View style={styles.themeOptionIcon}>
                  <Ionicons name="sunny-outline" size={24} color={colors.primary} />
                </View>
                <View style={styles.themeOptionText}>
                  <Text style={[styles.themeOptionTitle, typography.bodyLarge, { color: colors.text }]}>Light</Text>
                  <Text style={[styles.themeOptionDesc, typography.bodySmall, { color: colors.textSecondary }]}>Always use light mode</Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.themeOptionRadio,
                    { borderColor: !isDark ? colors.primary : colors.border },
                    !isDark ? { backgroundColor: `${colors.primary}20` } : null,
                  ]}
                  onPress={() => setMode('light')}
                >
                  {!isDark && <Ionicons name="checkmark" size={16} color={colors.primary} />}
                </TouchableOpacity>
              </View>
              <View style={styles.themeOptionRow}>
                <View style={styles.themeOptionIcon}>
                  <Ionicons name="moon-outline" size={24} color={colors.primary} />
                </View>
                <View style={styles.themeOptionText}>
                  <Text style={[styles.themeOptionTitle, typography.bodyLarge, { color: colors.text }]}>Dark</Text>
                  <Text style={[styles.themeOptionDesc, typography.bodySmall, { color: colors.textSecondary }]}>Always use dark mode</Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.themeOptionRadio,
                    { borderColor: isDark ? colors.primary : colors.border },
                    isDark ? { backgroundColor: `${colors.primary}20` } : null,
                  ]}
                  onPress={() => setMode('dark')}
                >
                  {isDark && <Ionicons name="checkmark" size={16} color={colors.primary} />}
                </TouchableOpacity>
              </View>
              <View style={styles.themeOptionRow}>
                <View style={styles.themeOptionIcon}>
                  <Ionicons name="contrast-outline" size={24} color={colors.primary} />
                </View>
                <View style={styles.themeOptionText}>
                  <Text style={[styles.themeOptionTitle, typography.bodyLarge, { color: colors.text }]}>System</Text>
                  <Text style={[styles.themeOptionDesc, typography.bodySmall, { color: colors.textSecondary }]}>Match device settings</Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.themeOptionRadio,
                    { borderColor: mode === 'system' ? colors.primary : colors.border },
                  ]}
                  onPress={() => setMode('system')}
                >
                  {mode === 'system' && <Ionicons name="checkmark" size={16} color={colors.primary} />}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Interactive Notification Menu Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}>
          <View style={[styles.modalContent, Shadows.modal, { backgroundColor: colors.surface, borderTopLeftRadius: BorderRadius.xl, borderTopRightRadius: BorderRadius.xl }]}>
            {/* Header */}
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <View style={styles.modalTitleRow}>
                <Ionicons name="notifications" size={20} color={colors.primary} />
                <Text style={[styles.modalTitle, typography.titleLarge, { color: colors.text }]}>Notifications</Text>
                {unreadCount > 0 && (
                  <View style={[styles.unreadTag, { backgroundColor: colors.dangerLight }]}>
                    <Text style={[styles.unreadTagText, typography.labelMedium, { color: colors.danger }]}>{unreadCount} new</Text>
                  </View>
                )}
              </View>

              <View style={styles.modalHeaderActions}>
                {unreadCount > 0 && (
                  <TouchableOpacity onPress={markAllRead} style={styles.markReadBtn}>
                    <Text style={[styles.markReadText, typography.labelMedium, { color: colors.primary }]}>Mark read</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={() => setModalVisible(false)}
                  style={[styles.closeBtn, { backgroundColor: colors.background }]}
                >
                  <Ionicons name="close" size={22} color={colors.text} />
                </TouchableOpacity>
              </View>
            </View>

            {/* List */}
            <ScrollView
              style={styles.notifScroll}
              contentContainerStyle={styles.notifScrollContent}
              showsVerticalScrollIndicator={false}
            >
              {notifications.length === 0 ? (
                <View style={styles.emptyNotifs}>
                  <Ionicons name="notifications-off-outline" size={40} color={colors.textMuted} />
                  <Text style={[styles.emptyTitle, typography.titleMedium, { color: colors.text }]}>No Notifications</Text>
                  <Text style={[styles.emptySubtitle, typography.bodyMedium, { color: colors.textSecondary }]}>You're all caught up! New orders and updates will appear here.</Text>
                </View>
              ) : (
                notifications.map((item) => {
                  const isUnread = !readIds.has(item.id);
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[
                        styles.notifCard,
                        isUnread && styles.notifCardUnread,
                        { backgroundColor: isUnread ? colors.background : colors.background, borderColor: colors.border },
                      ]}
                      onPress={() => handleNotificationPress(item)}
                      activeOpacity={0.7}
                    >
                      <View style={[styles.notifIconBox, { backgroundColor: `${item.iconColor}15` }]}>
                        <Ionicons name={item.icon} size={20} color={item.iconColor} />
                      </View>

                      <View style={styles.notifTextCol}>
                        <View style={styles.notifTopRow}>
                          <Text style={[
                            styles.notifItemTitle,
                            typography.bodyMedium,
                            isUnread && styles.notifBoldTitle,
                            { color: colors.text, fontWeight: isUnread ? '800' : '600' },
                          ]}>
                            {item.title}
                          </Text>
                          <Text style={[styles.notifTime, typography.bodySmall, { color: colors.textMuted }]}>{item.time}</Text>
                        </View>
                        <Text style={[styles.notifMessage, typography.bodySmall, { color: colors.textSecondary }]} numberOfLines={2}>
                          {item.message}
                        </Text>
                        {item.route && (
                          <View style={styles.notifActionPrompt}>
                            <Text style={[styles.notifActionText, typography.labelMedium, { color: colors.primary }]}>Tap to view details</Text>
                            <Ionicons name="chevron-forward" size={12} color={colors.primary} />
                          </View>
                        )}
                      </View>

                      {isUnread && <View style={styles.unreadDot} />}
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>

            {/* Footer */}
            {notifications.length > 0 && (
              <View style={[styles.modalFooter, { borderTopColor: colors.border }]}>
                <TouchableOpacity
                  style={styles.clearAllBtn}
                  onPress={handleClearAll}
                >
                  <Ionicons name="trash-outline" size={16} color={colors.danger} />
                  <Text style={[styles.clearAllText, typography.labelMedium, { color: colors.danger }]}>Clear All Notifications</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderBottomWidth: 1,
  },
  mockBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.sm,
  },
  mockBannerText: {
    fontSize: 11,
    marginLeft: 6,
    flex: 1,
    fontWeight: '500',
  },
  rootBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
  },
  rootLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  rootBannerText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6B21A8',
  },
  rootSwitchBtn: {
    backgroundColor: '#7E22CE',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
  },
  rootSwitchText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleArea: {
    flex: 1,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  appName: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  badge: {
    marginLeft: Spacing.sm,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionButton: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  bellButton: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderWidth: 1,
  },
  badgeCountPill: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#EF4444',
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  badgeCountText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalContent: {
    maxHeight: '80%',
    minHeight: '40%',
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
  },
  modalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  unreadTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  unreadTagText: {
    fontSize: 11,
    fontWeight: '700',
  },
  modalHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  markReadBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  markReadText: {
    fontSize: 12,
    fontWeight: '600',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifScroll: {
    flex: 1,
  },
  notifScrollContent: {
    padding: Spacing.md,
    gap: 10,
  },
  notifCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    position: 'relative',
  },
  notifCardUnread: {
    borderLeftWidth: 3.5,
    borderLeftColor: '#1E3A8A',
  },
  notifIconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  notifTextCol: {
    flex: 1,
  },
  notifTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  notifItemTitle: {
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
    marginRight: 6,
  },
  notifBoldTitle: {
    fontWeight: '800',
  },
  notifTime: {
    fontSize: 11,
  },
  notifMessage: {
    fontSize: 12,
    lineHeight: 16,
  },
  notifActionPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  notifActionText: {
    fontSize: 11,
    fontWeight: '700',
  },
  unreadDot: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#1E3A8A',
  },
  emptyNotifs: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xl * 1.5,
    paddingHorizontal: Spacing.lg,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: Spacing.sm,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
  modalFooter: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    alignItems: 'center',
  },
  clearAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  clearAllText: {
    fontSize: 12,
    fontWeight: '600',
  },

  // Theme Modal Styles
  themeModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  themeModalContent: {
    maxHeight: '70%',
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
  },
  themeModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
  },
  themeModalTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  themeCloseBtn: {
    padding: 4,
  },
  themeModalBody: {
    padding: Spacing.md,
    gap: 8,
  },
  themeOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  themeOptionIcon: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.md,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  themeOptionText: {
    flex: 1,
  },
  themeOptionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  themeOptionDesc: {
    fontSize: 12,
    marginTop: 2,
  },
  themeOptionRadio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});