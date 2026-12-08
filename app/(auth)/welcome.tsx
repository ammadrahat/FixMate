import React, { useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, BorderRadius, Shadows, ColorsType } from '@/constants/Theme';
import { Button } from '@/components/Button';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';

export default function WelcomeScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const router = useRouter();
  const { login, isMockMode } = useAuth();

  const handleQuickDemo = async (role: 'customer' | 'provider') => {
    const email = role === 'customer' ? 'customer@fixmate.com' : 'provider@fixmate.com';
    const { error } = await login(email, 'password123');
    if (error) {
      Alert.alert(
        'Demo Account Unavailable',
        'Live Supabase mode is active and this demo account is not registered. Please Sign Up or Log In with your account.',
        [
          { text: 'Log In', onPress: () => router.push('/(auth)/login') },
          { text: 'Sign Up', onPress: () => router.push('/(auth)/signup') },
        ]
      );
      return;
    }
    router.replace(role === 'customer' ? '/(customer)' : '/(provider)');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Brand Hero */}
        <View style={styles.heroSection}>
          <View style={styles.logoCircle}>
            <Ionicons name="construct" size={48} color="#FFFFFF" />
          </View>
          <Text style={styles.appName}>FixMate</Text>
          <Text style={styles.tagline}>Home Services at Your Doorstep</Text>
          <Text style={styles.subtext}>
            Connect with skilled plumbers, electricians, masons, carpenters, and painters across Pakistan.
          </Text>
        </View>

        {/* Trade Badges */}
        <View style={styles.tradeGrid}>
          {[
            { icon: 'water', label: 'Plumbing' },
            { icon: 'flash', label: 'Electrical' },
            { icon: 'construct', label: 'Masonry' },
            { icon: 'hammer', label: 'Carpentry' },
            { icon: 'color-palette', label: 'Painting' },
            { icon: 'cube', label: 'Appliances' },
          ].map((item, index) => (
            <View key={index} style={styles.tradePill}>
              <Ionicons
                name={item.icon as keyof typeof Ionicons.glyphMap}
                size={16}
                color={colors.primary}
              />
              <Text style={styles.tradePillText}>{item.label}</Text>
            </View>
          ))}
        </View>

        {/* Feature Highlights */}
        <View style={styles.featuresCard}>
          <View style={styles.featureItem}>
            <View style={styles.featureIcon}>
              <Ionicons name="shield-checkmark" size={20} color={colors.success} />
            </View>
            <View style={styles.featureTextContainer}>
              <Text style={styles.featureTitle}>Verified Professionals</Text>
              <Text style={styles.featureSubtitle}>
                Vetted tradespeople with background and skill checks.
              </Text>
            </View>
          </View>

          <View style={styles.featureItem}>
            <View style={styles.featureIcon}>
              <Ionicons name="pricetag" size={20} color={colors.accent} />
            </View>
            <View style={styles.featureTextContainer}>
              <Text style={styles.featureTitle}>Upfront Transparent Rates</Text>
              <Text style={styles.featureSubtitle}>
                Clear estimates without hidden charges.
              </Text>
            </View>
          </View>

          <View style={styles.featureItem}>
            <View style={styles.featureIcon}>
              <Ionicons name="time" size={20} color={colors.warning} />
            </View>
            <View style={styles.featureTextContainer}>
              <Text style={styles.featureTitle}>Fast Response</Text>
              <Text style={styles.featureSubtitle}>
                Instant confirmation and real-time job updates.
              </Text>
            </View>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionSection}>
          <Button
            title="Create an Account"
            variant="primary"
            size="lg"
            onPress={() => router.push('/(auth)/signup')}
            style={styles.mainButton}
          />
          <Button
            title="Log In"
            variant="outline"
            size="lg"
            onPress={() => router.push('/(auth)/login')}
            style={styles.outlineButton}
          />

          {/* Quick Demo Instant Access */}
          <View style={styles.demoBox}>
            <Text style={styles.demoTitle}>Quick 1-Click Preview:</Text>
            <View style={styles.demoButtonsRow}>
              <TouchableOpacity
                style={styles.demoChip}
                onPress={() => handleQuickDemo('customer')}
                activeOpacity={0.7}
              >
                <Ionicons name="person-outline" size={14} color={colors.primary} />
                <Text style={styles.demoChipText}>Demo Customer</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.demoChip}
                onPress={() => handleQuickDemo('provider')}
                activeOpacity={0.7}
              >
                <Ionicons name="briefcase-outline" size={14} color={colors.accent} />
                <Text style={styles.demoChipText}>Demo Provider</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ColorsType, _isDark: boolean) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    container: {
      paddingHorizontal: Spacing.lg,
      paddingVertical: Spacing.xl,
      alignItems: 'center',
    },
    heroSection: {
      alignItems: 'center',
      marginTop: Spacing.md,
      marginBottom: Spacing.lg,
    },
    logoCircle: {
      width: 80,
      height: 80,
      borderRadius: 40,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: Spacing.md,
      ...Shadows.raised,
    },
    appName: {
      fontSize: 34,
      fontWeight: '900',
      color: colors.primary,
      letterSpacing: -1,
    },
    tagline: {
      fontSize: 18,
      fontWeight: '600',
      color: colors.text,
      marginTop: 4,
      textAlign: 'center',
    },
    subtext: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: 'center',
      marginTop: 8,
      lineHeight: 20,
      maxWidth: 320,
    },
    tradeGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: 8,
      marginVertical: Spacing.md,
    },
    tradePill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: BorderRadius.full,
      borderWidth: 1,
      borderColor: colors.border,
    },
    tradePillText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.text,
      marginLeft: 6,
    },
    featuresCard: {
      width: '100%',
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.lg,
      padding: Spacing.md,
      marginVertical: Spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    featureItem: {
      flexDirection: 'row',
      alignItems: 'center',
      marginVertical: 6,
    },
    featureIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: Spacing.md,
      ...Shadows.card,
    },
    featureTextContainer: {
      flex: 1,
    },
    featureTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.text,
    },
    featureSubtitle: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 1,
    },
    actionSection: {
      width: '100%',
      marginTop: Spacing.md,
    },
    mainButton: {
      marginBottom: Spacing.md,
    },
    outlineButton: {
      marginBottom: Spacing.lg,
    },
    demoBox: {
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.md,
      padding: Spacing.md,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
    },
    demoTitle: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textSecondary,
      marginBottom: Spacing.xs,
    },
    demoButtonsRow: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 4,
    },
    demoChip: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.background,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: BorderRadius.full,
      borderWidth: 1,
      borderColor: colors.borderDark,
    },
    demoChipText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.text,
      marginLeft: 5,
    },
  });
