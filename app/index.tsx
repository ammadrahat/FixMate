import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';

export default function IndexGateway() {
  const { user, role, isLoading } = useAuth();
  const { colors } = useTheme();

  if (isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Text style={[styles.logoText, { color: colors.primary }]}>FixMate</Text>
        <Text style={[styles.tagline, { color: colors.textSecondary }]}>Home Services Marketplace</Text>
        <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
      </View>
    );
  }

  // Not logged in -> Redirect to Welcome screen
  if (!user || !role) {
    return <Redirect href="/(auth)/welcome" />;
  }

  // Role-based routing
  if (role === 'admin' || role === 'provider') {
    return <Redirect href="/(provider)" />;
  }

  return <Redirect href="/(customer)" />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 14,
    marginTop: 6,
  },
  loader: {
    marginTop: 24,
  },
});
