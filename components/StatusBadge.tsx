import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BorderRadius } from '@/constants/Theme';
import { useTheme } from '@/context/ThemeContext';

interface StatusBadgeProps {
  status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const { colors, isDark } = useTheme();
  const normalized = status.toLowerCase();

  let bg = isDark ? colors.surface : '#F1F5F9';
  let text = colors.textSecondary;

  switch (normalized) {
    case 'approved':
    case 'completed':
    case 'available':
      bg = colors.successLight;
      text = isDark ? '#6EE7B7' : '#15803D';
      break;
    case 'pending':
    case 'busy':
      bg = colors.warningLight;
      text = isDark ? '#FCD34D' : '#B45309';
      break;
    case 'in_progress':
    case 'accepted':
      bg = colors.accentLight;
      text = isDark ? '#BAE6FD' : '#0369A1';
      break;
    case 'cancelled':
    case 'rejected':
      bg = colors.dangerLight;
      text = isDark ? '#FCA5A5' : '#B91C1C';
      break;
    case 'postponed':
      bg = isDark ? '#7C2D12' : '#FFF7ED';
      text = isDark ? '#FDBA74' : '#C2410C';
      break;
  }

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: text }]}>
        {status.replace('_', ' ').toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
