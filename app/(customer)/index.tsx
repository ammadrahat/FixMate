import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TextInput,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { useHaptics } from '@/hooks/useHaptics';
import { Spacing, BorderRadius, Shadows } from '@/constants/Theme';
import { Header } from '@/components/Header';
import { CategoryCard } from '@/components/CategoryCard';
import { AIDiagnoseModal } from '@/components/AIDiagnoseModal';
import { SERVICE_CATEGORIES } from '@/constants/Categories';
import { AIDiagnosisResult } from '@/types';

export default function CustomerHomeScreen() {
  const router = useRouter();
  const { colors, isDark, typography } = useTheme();
  const { profile } = useAuth();
  const { language, toggleLanguage, t } = useLanguage();
  const { lightImpact } = useHaptics();
  const [searchQuery, setSearchQuery] = useState('');
  const [aiModalVisible, setAiModalVisible] = useState(false);

  const filteredCategories = SERVICE_CATEGORIES.filter((cat) =>
    cat.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    cat.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
    cat.popularServices.some((s) => s.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <Header />
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Page Heading + Language Toggle */}
        <View style={styles.topControlRow}>
          <Text style={[styles.welcomeGreeting, typography.headlineMedium, { color: colors.text }]}>
            {t('findAndBook')}
          </Text>
          <TouchableOpacity
            onPress={toggleLanguage}
            style={[styles.langPill, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Ionicons name="language" size={14} color={colors.primary} />
            <Text style={[styles.langPillText, { color: colors.text }]}>
              {language === 'en' ? 'اردو' : 'EN'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Search Bar + AI Snap CTA */}
        <View style={[styles.searchContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="search" size={20} color={colors.textSecondary} style={styles.searchIcon} />
          <TextInput
            placeholder="Search plumber, AC, geyser, carpenter..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={[styles.searchInput, typography.bodyMedium, { color: colors.text }]}
          />
          {Boolean(searchQuery) && (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={{ marginRight: 6 }}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={() => setAiModalVisible(true)}
            style={[styles.aiChip, { backgroundColor: colors.primary }]}
          >
            <Ionicons name="sparkles" size={13} color="#FFFFFF" />
            <Text style={styles.aiChipText}>{t('aiDiagnose')}</Text>
          </TouchableOpacity>
        </View>

        {/* Trending #Tag Quick Navigation */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, marginBottom: Spacing.md }}
        >
          {[
            { label: '#ACService', tag: 'AC', icon: 'snow-outline' as const },
            { label: '#WaterLeak', tag: 'Leak', icon: 'water-outline' as const },
            { label: '#Geyser', tag: 'Geyser', icon: 'flame-outline' as const },
            { label: '#Termite', tag: 'Termite', icon: 'bug-outline' as const },
            { label: '#UPSWiring', tag: 'UPS', icon: 'flash-outline' as const },
            { label: '#SofaWash', tag: 'Sofa', icon: 'sparkles-outline' as const },
          ].map((chip) => (
            <TouchableOpacity
              key={chip.label}
              onPress={() => {
                lightImpact();
                router.push({ pathname: '/(customer)/services', params: { tag: chip.tag } });
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: BorderRadius.full,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
              }}
              activeOpacity={0.8}
            >
              <Ionicons name={chip.icon} size={13} color={colors.primary} />
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                {chip.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Emergency / Fast Booking Banner */}
        <View style={[styles.promoBanner, { backgroundColor: isDark ? colors.surface : '#0F172A', borderColor: colors.border, borderWidth: isDark ? 1 : 0 }]}>
          <View style={styles.promoTextContainer}>
            <View style={styles.promoBadge}>
              <Text style={styles.promoBadgeText}>URGENT SERVICE</Text>
            </View>
            <Text style={styles.promoTitle}>{t('urgentTitle')}</Text>
            <Text style={[styles.promoSubtitle, { color: isDark ? colors.textSecondary : '#94A3B8' }]}>
              {t('urgentSubtitle')}
            </Text>
            <TouchableOpacity
              style={[styles.promoButton, { backgroundColor: colors.accent }]}
              onPress={() => router.push('/(customer)/services')}
              activeOpacity={0.8}
            >
              <Text style={styles.promoButtonText}>{t('bookFastFix')}</Text>
              <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
          <View style={styles.promoIconBox}>
            <Ionicons name="speedometer" size={48} color={colors.accent} />
          </View>
        </View>

        {/* Section Title */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, typography.titleLarge, { color: colors.text }]}>{t('serviceCategories')}</Text>
          <TouchableOpacity onPress={() => router.push('/(customer)/services')}>
            <Text style={[styles.seeAllText, typography.labelLarge, { color: colors.primary }]}>{t('viewCatalog')}</Text>
          </TouchableOpacity>
        </View>

        {/* Categories List */}
        {filteredCategories.length === 0 ? (
          <View style={styles.noResults}>
            <Ionicons name="search-outline" size={32} color={colors.textMuted} />
            <Text style={[styles.noResultsText, typography.bodyMedium, { color: colors.textSecondary }]}>No services match your search.</Text>
          </View>
        ) : (
          filteredCategories.map((category, idx) => (
            <Animated.View
              key={category.id}
              entering={FadeInDown.delay(Math.min(idx, 8) * 35).springify().damping(18)}
            >
              <CategoryCard
                category={category}
                onPress={() => {
                  lightImpact();
                  router.push({
                    pathname: '/(customer)/services',
                    params: { category: category.name },
                  });
                }}
              />
            </Animated.View>
          ))
        )}

        {/* Trust Badges */}
        <View style={[styles.trustSection, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.trustTitle, typography.titleMedium, { color: colors.text }]}>The FixMate Guarantee</Text>
          <View style={styles.trustGrid}>
            <View style={[styles.trustItem, { backgroundColor: colors.background, borderColor: colors.border }]}>
              <Ionicons name="shield-checkmark" size={24} color={colors.primary} />
              <Text style={[styles.trustItemTitle, typography.labelLarge, { color: colors.text }]}>QR + CNIC Verified</Text>
              <Text style={[styles.trustItemDesc, typography.bodySmall, { color: colors.textSecondary }]}>Scan Ustad QR badge at doorstep</Text>
            </View>
            <View style={[styles.trustItem, { backgroundColor: colors.background, borderColor: colors.border }]}>
              <Ionicons name="sparkles-outline" size={24} color={colors.success} />
              <Text style={[styles.trustItemTitle, typography.labelLarge, { color: colors.text }]}>AI Fair Pricing</Text>
              <Text style={[styles.trustItemDesc, typography.bodySmall, { color: colors.textSecondary }]}>Instant photo quote or competitive bids</Text>
            </View>
            <View style={[styles.trustItem, { backgroundColor: colors.background, borderColor: colors.border }]}>
              <Ionicons name="receipt-outline" size={24} color={colors.accent} />
              <Text style={[styles.trustItemTitle, typography.labelLarge, { color: colors.text }]}>Live Parts Approval</Text>
              <Text style={[styles.trustItemDesc, typography.bodySmall, { color: colors.textSecondary }]}>Approve part photos before paying</Text>
            </View>
            <View style={[styles.trustItem, { backgroundColor: colors.background, borderColor: colors.border }]}>
              <Ionicons name="refresh-outline" size={24} color={colors.warning} />
              <Text style={[styles.trustItemTitle, typography.labelLarge, { color: colors.text }]}>15-Day Warranty</Text>
              <Text style={[styles.trustItemDesc, typography.bodySmall, { color: colors.textSecondary }]}>Before/After proof + free rework</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      <AIDiagnoseModal
        visible={aiModalVisible}
        onClose={() => setAiModalVisible(false)}
        city={profile?.city || 'Rawalpindi'}
        onBookDiagnosis={(diag: AIDiagnosisResult, desc: string) => {
          router.push({
            pathname: '/(customer)/services',
            params: {
              category: diag.category,
              aiTitle: diag.suggestedTitle,
              aiPrice: String(Math.round((diag.minPricePkr + diag.maxPricePkr) / 2)),
              aiDesc: desc || `AI Estimated Part: ${diag.likelyPart}`,
            },
          });
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    padding: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  topControlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  welcomeGreeting: {
    fontSize: 20,
    fontWeight: '800',
  },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  langPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  aiChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: BorderRadius.sm,
  },
  aiChipText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    height: 48,
    borderWidth: 1,
    marginBottom: Spacing.md,
  },
  searchIcon: {
    marginRight: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  promoBanner: {
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.lg,
    ...Shadows.raised,
  },
  promoTextContainer: {
    flex: 1,
    paddingRight: Spacing.sm,
  },
  promoBadge: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BorderRadius.xs,
    alignSelf: 'flex-start',
    marginBottom: 6,
  },
  promoBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  promoTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 4,
  },
  promoSubtitle: {
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 10,
  },
  promoButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
  },
  promoButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  promoIconBox: {
    width: 60,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: '600',
  },
  noResults: {
    alignItems: 'center',
    padding: Spacing.xl,
  },
  noResultsText: {
    fontSize: 14,
    marginTop: 8,
  },
  trustSection: {
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginTop: Spacing.md,
    borderWidth: 1,
  },
  trustTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: Spacing.md,
    textAlign: 'center',
  },
  trustGrid: {
    gap: 12,
  },
  trustItem: {
    alignItems: 'center',
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  trustItemTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 4,
  },
  trustItemDesc: {
    fontSize: 11,
    textAlign: 'center',
    marginTop: 2,
  },
});