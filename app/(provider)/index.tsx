import React from 'react';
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
import { Colors, Spacing, BorderRadius, Shadows } from '@/constants/Theme';
import { Header } from '@/components/Header';
import { useAuth } from '@/context/AuthContext';
import { useSyncedOrders } from '@/context/SyncContext';

export default function ProviderDashboardScreen() {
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
                  { backgroundColor: isAvailable ? Colors.success : Colors.warning },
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
            trackColor={{ false: '#CBD5E1', true: Colors.successLight }}
            thumbColor={isAvailable ? Colors.success : '#94A3B8'}
          />
        </View>

        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          <TouchableOpacity
            style={[styles.statBox, Shadows.card]}
            onPress={() => router.push('/(provider)/requests')}
            activeOpacity={0.8}
          >
            <View style={[styles.statIconBox, { backgroundColor: Colors.accentLight }]}>
              <Ionicons name="notifications" size={20} color={Colors.accent} />
            </View>
            <Text style={styles.statValue}>{newRequests.length}</Text>
            <Text style={styles.statLabel}>New Requests</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.statBox, Shadows.card]}
            onPress={() => router.push('/(provider)/jobs')}
            activeOpacity={0.8}
          >
            <View style={[styles.statIconBox, { backgroundColor: '#DCFCE7' }]}>
              <Ionicons name="briefcase" size={20} color={Colors.success} />
            </View>
            <Text style={styles.statValue}>{activeJobs.length}</Text>
            <Text style={styles.statLabel}>Active Jobs</Text>
          </TouchableOpacity>

          <View style={[styles.statBox, Shadows.card]}>
            <View style={[styles.statIconBox, { backgroundColor: '#FEF3C7' }]}>
              <Ionicons name="star" size={20} color={Colors.warning} />
            </View>
            <Text style={styles.statValue}>{(providerData?.rating ?? 5.0).toFixed(1)} ★</Text>
            <Text style={styles.statLabel}>Rating ({providerData?.rating_count ?? 0})</Text>
          </View>

          <View style={[styles.statBox, Shadows.card]}>
            <View style={[styles.statIconBox, { backgroundColor: '#EDE9FE' }]}>
              <Ionicons name="cash" size={20} color="#7C3AED" />
            </View>
            <Text style={styles.statValue}>{formattedEarnings}</Text>
            <Text style={styles.statLabel}>Earned ({completedJobs.length} jobs)</Text>
          </View>
        </View>

        {/* Pending Requests Alert */}
        <View style={[styles.requestCard, Shadows.card]}>
          <View style={styles.requestHeader}>
            <View style={styles.alertBadge}>
              <Ionicons name="flash" size={14} color="#B45309" />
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
            <Ionicons name="location-outline" size={14} color={Colors.textSecondary} />{' '}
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
            <Ionicons name="checkmark-circle-outline" size={18} color={Colors.primary} />
            <Text style={styles.tipText}>Carry your CNIC and FixMate digital badge to every job.</Text>
          </View>
          <View style={styles.tipRow}>
            <Ionicons name="checkmark-circle-outline" size={18} color={Colors.primary} />
            <Text style={styles.tipText}>Always give clear cost breakdown before starting repairs.</Text>
          </View>
          <View style={styles.tipRow}>
            <Ionicons name="checkmark-circle-outline" size={18} color={Colors.primary} />
            <Text style={styles.tipText}>Keep customer rating above 4.5 to receive premium urgent jobs.</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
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
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  statusOffline: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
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
    color: Colors.text,
  },
  statusDesc: {
    fontSize: 12,
    color: Colors.textSecondary,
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
    backgroundColor: '#FFFFFF',
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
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
    color: Colors.text,
  },
  statLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
    fontWeight: '500',
  },
  requestCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  requestHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  alertBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BorderRadius.xs,
    gap: 4,
  },
  alertBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#B45309',
  },
  requestTime: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  requestService: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
    marginTop: Spacing.sm,
  },
  requestLocation: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  requestFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  offeredLabel: {
    fontSize: 10,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  offeredValue: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.primary,
  },
  actionBtn: {
    backgroundColor: Colors.primary,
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
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  guidelinesTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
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
    color: Colors.textSecondary,
    lineHeight: 17,
  },
});
