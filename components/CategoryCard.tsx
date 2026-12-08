import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ServiceCategory } from '@/types';
import { useTheme } from '@/context/ThemeContext';
import { Spacing, BorderRadius, Shadows, Typography } from '@/constants/Theme';
import { AnimatedPressable } from '@/components/ui';

interface CategoryCardProps {
  category: ServiceCategory;
  onPress?: () => void;
  compact?: boolean;
}

export function CategoryCard({
  category,
  onPress,
  compact = false,
}: CategoryCardProps) {
  const { colors, typography } = useTheme();

  if (compact) {
    return (
      <AnimatedPressable
        onPress={onPress}
        pressScale={0.95}
        style={[
          styles.compactCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
          Shadows.card,
        ]}
      >
        <View style={[styles.compactIconBox, { backgroundColor: category.bgLight }]}>
          <Ionicons
            name={category.icon as keyof typeof Ionicons.glyphMap}
            size={24}
            color={category.color}
          />
        </View>
        <Text style={[styles.compactTitle, typography.labelMedium, { color: colors.text }]} numberOfLines={1}>
          {category.name}
        </Text>
      </AnimatedPressable>
    );
  }

  return (
    <AnimatedPressable
      onPress={onPress}
      pressScale={0.98}
      style={[
        styles.fullCard,
        { backgroundColor: colors.surface, borderColor: colors.border },
        Shadows.card,
      ]}
    >
      <View style={styles.cardHeader}>
        <View style={[styles.iconBox, { backgroundColor: category.bgLight }]}>
          <Ionicons
            name={category.icon as keyof typeof Ionicons.glyphMap}
            size={28}
            color={category.color}
          />
        </View>
        <View style={styles.titleContainer}>
          <Text style={[styles.title, typography.titleMedium, { color: colors.text }]}>{category.name}</Text>
          <Text style={[styles.badgeCount, typography.bodySmall, { color: colors.textSecondary }]}>
            {category.popularServices.length} Services
          </Text>
        </View>
      </View>

      <Text style={[styles.description, typography.bodySmall, { color: colors.textSecondary }]} numberOfLines={2}>
        {category.description}
      </Text>

      <View style={styles.tagsContainer}>
        {category.popularServices.slice(0, 2).map((srv, index) => (
          <View key={index} style={[styles.tag, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <Text style={[styles.tagText, typography.labelMedium, { color: colors.textSecondary }]}>{srv}</Text>
          </View>
        ))}
        {category.popularServices.length > 2 && (
          <View style={[styles.tag, styles.moreTag, { backgroundColor: colors.accentLight, borderColor: 'transparent' }]}>
            <Text style={[styles.moreTagText, typography.labelMedium, { color: colors.accent }]}>
              +{category.popularServices.length - 2} more
            </Text>
          </View>
        )}
      </View>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  fullCard: {
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  titleContainer: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  badgeCount: {
    fontSize: 12,
    marginTop: 2,
  },
  description: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: Spacing.sm,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
  },
  tagText: {
    fontSize: 11,
    fontWeight: '500',
  },
  moreTag: {
    borderColor: 'transparent',
  },
  moreTagText: {
    fontSize: 11,
    fontWeight: '600',
  },

  // Compact layout (used in grid/horizontal carousels)
  compactCard: {
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    width: 100,
    marginRight: Spacing.sm,
    borderWidth: 1,
  },
  compactIconBox: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  compactTitle: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
});