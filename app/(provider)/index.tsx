import React, { useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, BorderRadius, Shadows, ColorsType } from '@/constants/Theme';
import { useTheme } from '@/context/ThemeContext';
import { Header } from '@/components/Header';
import { useAuth } from '@/context/AuthContext';
import { useSyncedOrders } from '@/context/SyncContext';

export default function ProviderDashboardScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const router = useRouter();
  const { user, profile, providerData, toggleAvailability, isRoot } = useAuth();
  const currentProviderId = user?.id || profile?.id || 'prov-1';
  const { orders } = useSyncedOrders();

  const isAvailable = providerData?.is_available ?? true;
  const trade = providerData?.trade || 'Home Services Technician';
  const providerTrade = trade.toLowerCase();

  const newRequests = orders.filter((o) => {
    if (o.status !== 'pending') return false;
    if (o.provider_id && o.provider_id !== currentProviderId) return false;
    if ((o.declined_provider_ids || []).includes(currentProviderId)) return false;
    if (
      !isRoot &&
      providerTrade !== 'home services technician' &&
      !providerTrade.includes('all trades') &&
      o.category &&
      o.category.toLowerCase() !== providerTrade
    ) {
      return false;
    }
    return true;
  });

  const activeJobs = orders.filter(
    (o) =>
      (o.status === 'in_progress' || o.status === 'accepted') &&
      o.provider_id === currentProviderId
  );

  const completedJobs = orders.filter(
    (o) => o.status === 'completed' && o.provider_id === currentProviderId
  );

  const totalEarnings = completedJobs.reduce((sum, job) => sum + (Number(job.amount) || 0), 0);
  const formattedEarnings =
    totalEarnings >= 1000
      ? `Rs. ${(totalEarnings / 1000).toFixed(totalEarnings % 1000 === 0 ? 0 : 1)}k`
      : `Rs. ${totalEarnings.toLocaleString()}`;

  const latestPending = newRequests[0];

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header
        title="Provider Dashboard"
        subtitle={`FixMate Pro — ${trade}`}
      />
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Availability Toggle Banner */}
        <View style={[styles.statusCard, isAvailable ? styles.statusActive : styles.statusOffline]}>
          <View style={styles.statusInfo}>
            <View style={styles.statusIndicatorRow}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: isAvailable ? colors.success : colors.warning },
                ]}
              />
              <Text style={styles.statusTitle}>
                {isAvailable ? 'Available for New Jobs' : 'Currently Offline (Busy)'}
              </Text>
            </View>
            <Text style={styles.statusDesc}>
              {isAvailable
                ? 'Customers in your area can discover and send you job requests.'
                : 'Turn ON availability when you are ready to receive new service orders.'}
            </Text>
          </View>
          <Switch
            value={isAvailable}
            onValueChange={toggleAvailability}
            trackColor={{ false: colors.border, true: colors.successLight }}
            thumbColor={isAvailable ? colors.success : colors.textMuted}
          />
        </View>

        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          <TouchableOpacity
            style={[styles.statBox, Shadows.card]}
            onPress={() => router.push('/(provider)/requests')}
            activeOpacity={0.8}
          >
            <View style={[styles.statIconBox, { backgroundColor: colors.accentLight }]}>
              <Ionicons name="notifications" size={20} color={colors.accent} />
            </View>
            <Text style={styles.statValue}>{newRequests.length}</Text>
            <Text style={styles.statLabel}>New Requests</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.statBox, Shadows.card]}
            onPress={() => router.push('/(provider)/jobs')}
            activeOpacity={0.8}
          >
            <View style={[styles.statIconBox, { backgroundColor: colors.successLight }]}>
              <Ionicons name="briefcase" size={20} color={colors.success} />
            </View>
            <Text style={styles.statValue}>{activeJobs.length}</Text>
            <Text style={styles.statLabel}>Active Jobs</Text>
          </TouchableOpacity>

          <View style={[styles.statBox, Shadows.card]}>
            <View style={[styles.statIconBox, { backgroundColor: colors.warningLight }]}>
              <Ionicons name="star" size={20} color={colors.warning} />
            </View>
            <Text style={styles.statValue}>{(providerData?.rating ?? 5.0).toFixed(1)} ★</Text>
            <Text style={styles.statLabel}>Rating ({providerData?.rating_count ?? 0})</Text>
          </View>

          <View style={[styles.statBox, Shadows.card]}>
            <View style={[styles.statIconBox, { backgroundColor: isDark ? '#3B0764' : '#EDE9FE' }]}>
              <Ionicons name="cash" size={20} color={isDark ? '#C4B5FD' : '#7C3AED'} />
            </View>
            <Text style={styles.statValue}>{formattedEarnings}</Text>
            <Text style={styles.statLabel}>Earned ({completedJobs.length} jobs)</Text>
          </View>
        </View>

        {/* Pending Requests Alert */}
        <View style={[styles.requestCard, Shadows.card]}>
          <View style={styles.requestHeader}>
            <View style={styles.alertBadge}>
              <Ionicons name="flash" size={14} color={isDark ? '#FCD34D' : '#B45309'} />
              <Text style={styles.alertBadgeText}>
                {latestPending ? 'URGENT REQUEST' : 'JOB RADAR'}
              </Text>
            </View>
            <Text style={styles.requestTime}>
              {latestPending ? latestPending.scheduled_date : 'All caught up'}
            </Text>
          </View>

          <Text style={styles.requestService}>
            {latestPending ? latestPending.service_title : 'No Pending Requests Right Now'}
          </Text>
          <Text style={styles.requestLocation}>
            <Ionicons name="location-outline" size={14} color={colors.textSecondary} />{' '}
            {latestPending
              ? `${latestPending.address}${latestPending.city ? `, ${latestPending.city}` : ''}`
              : 'Stand by for upcoming customer bookings in your area'}
          </Text>

          <View style={styles.requestFooter}>
            <View>
              <Text style={styles.offeredLabel}>Offered Rate</Text>
              <Text style={styles.offeredValue}>
                {latestPending ? `Rs. ${latestPending.amount.toLocaleString()}` : 'Standard Rates'}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => router.push('/(provider)/requests')}
            >
              <Text style={styles.actionBtnText}>View Requests</Text>
              <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Provider Guidelines */}
        <View style={styles.guidelinesCard}>
          <Text style={styles.guidelinesTitle}>Pro Tips for Success</Text>
          <View style={styles.tipRow}>
            <Ionicons name="checkmark-circle-outline" size={18} color={colors.primary} />
            <Text style={styles.tipText}>Carry your CNIC and FixMate digital badge to every job.</Text>
          </View>
          <View style={styles.tipRow}>
            <Ionicons name="checkmark-circle-outline" size={18} color={colors.primary} />
            <Text style={styles.tipText}>Always give clear cost breakdown before starting repairs.</Text>
          </View>
          <View style={styles.tipRow}>
            <Ionicons name="checkmark-circle-outline" size={18} color={colors.primary} />
            <Text style={styles.tipText}>Keep customer rating above 4.5 to receive premium urgent jobs.</Text>
          </View>
        </View>
      </ScrollView>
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
    statusCard: {
      borderRadius: BorderRadius.lg,
      padding: Spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: Spacing.md,
      borderWidth: 1,
    },
    statusActive: {
      backgroundColor: isDark ? '#052E16' : '#F0FDF4',
      borderColor: isDark ? '#166534' : '#BBF7D0',
    },
    statusOffline: {
      backgroundColor: isDark ? '#451A03' : '#FFFBEB',
      borderColor: isDark ? '#92400E' : '#FDE68A',
    },
    statusInfo: {
      flex: 1,
      paddingRight: Spacing.sm,
    },
    statusIndicatorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    statusDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
    statusTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
    },
    statusDesc: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 4,
      lineHeight: 16,
    },
    statsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
      marginBottom: Spacing.md,
    },
    statBox: {
      flex: 1,
      minWidth: '45%',
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.lg,
      padding: Spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    statIconBox: {
      width: 38,
      height: 38,
      borderRadius: BorderRadius.sm,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: Spacing.sm,
    },
    statValue: {
      fontSize: 20,
      fontWeight: '800',
      color: colors.text,
    },
    statLabel: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
      fontWeight: '500',
    },
    requestCard: {
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.lg,
      padding: Spacing.md,
      marginBottom: Spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    requestHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    alertBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.warningLight,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: BorderRadius.xs,
      gap: 4,
    },
    alertBadgeText: {
      fontSize: 10,
      fontWeight: '800',
      color: isDark ? '#FCD34D' : '#B45309',
    },
    requestTime: {
      fontSize: 11,
      color: colors.textSecondary,
    },
    requestService: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.text,
      marginTop: Spacing.sm,
    },
    requestLocation: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 4,
    },
    requestFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: Spacing.md,
      paddingTop: Spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.divider,
    },
    offeredLabel: {
      fontSize: 10,
      color: colors.textSecondary,
      textTransform: 'uppercase',
    },
    offeredValue: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.primary,
    },
    actionBtn: {
      backgroundColor: colors.primary,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: BorderRadius.sm,
      gap: 6,
    },
    actionBtnText: {
      color: '#FFFFFF',
      fontSize: 12,
      fontWeight: '700',
    },
    guidelinesCard: {
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.lg,
      padding: Spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    guidelinesTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.text,
      marginBottom: Spacing.sm,
    },
    tipRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
      marginVertical: 4,
    },
    tipText: {
      flex: 1,
      fontSize: 12,
      color: colors.textSecondary,
      lineHeight: 17,
    },
  });
