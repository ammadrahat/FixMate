import React, { useCallback } from 'react';
import { View, TouchableOpacity, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { useHaptics } from '@/hooks/useHaptics';
import { BorderRadius, Shadows, Typography } from '@/constants/Theme';

export function ThemeToggleSwitch() {
  const { isDark, toggleMode, colors, typography } = useTheme();
  const { lightImpact } = useHaptics();

  const handlePress = useCallback(() => {
    lightImpact();
    toggleMode();
  }, [lightImpact, toggleMode]);

  return (
    <TouchableOpacity
      style={[
        styles.container,
        {
          backgroundColor: colors.background,
          borderColor: colors.border,
        },
        Shadows.card,
      ]}
      onPress={handlePress}
      activeOpacity={0.8}
      accessibilityRole="switch"
      accessibilityState={{ checked: isDark }}
      accessibilityLabel="Toggle dark and light mode"
    >
      <View
        style={[
          styles.iconContainer,
          {
            backgroundColor: isDark ? colors.primary : colors.warningLight,
          },
        ]}
      >
        <Ionicons
          name={isDark ? 'moon' : 'sunny'}
          size={16}
          color={isDark ? '#FFFFFF' : colors.warning}
        />
      </View>
      <Text style={[styles.label, typography.labelMedium, { color: colors.text }]}>
        {isDark ? 'Dark' : 'Light'}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    gap: 6,
  },
  iconContainer: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    paddingRight: 4,
  },
});