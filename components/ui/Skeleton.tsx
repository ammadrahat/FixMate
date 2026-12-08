import React from 'react';
import { View, ViewStyle, StyleSheet } from 'react-native';
import { useTheme } from '@/context/ThemeContext';

interface SkeletonProps {
  style?: ViewStyle;
  width?: number | `${number}%`;
  height?: number;
  borderRadius?: number;
  variant?: 'rect' | 'circle' | 'text';
  lines?: number;
  lineHeight?: number;
  lineSpacing?: number;
}

export const Skeleton = ({ width = '100%', height = 16, borderRadius = 8, variant = 'rect', style }: SkeletonProps) => {
  const { colors } = useTheme();
  const dimensions: ViewStyle = variant === 'circle'
    ? { width: height, height, borderRadius: height / 2 }
    : { width, height, borderRadius };
  return <View style={[styles.skeleton, { backgroundColor: colors.border }, dimensions, style]} />;
};

export const SkeletonCard = ({ style, lines = 3 }: { style?: ViewStyle; lines?: number }) => {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }, style]}>
      <Skeleton width="100%" height={120} />
      <View style={styles.content}>
        <Skeleton width="60%" height={20} />
        {Array.from({ length: lines }, (_, i) => (
          <Skeleton key={i} width={i === lines - 1 ? '70%' : '100%'} height={14} style={{ marginTop: 6 }} />
        ))}
      </View>
    </View>
  );
};

export const SkeletonList = ({ count = 5 }: { count?: number; itemHeight?: number }) => (
  <View style={styles.list}>
    {Array.from({ length: count }, (_, i) => <SkeletonCard key={i} style={{ marginBottom: 16 }} />)}
  </View>
);
export const SkeletonServiceCard = () => <SkeletonCard />;

const styles = StyleSheet.create({
  skeleton: { backgroundColor: '#E2E8F0' },
  card: { borderRadius: 16, padding: 16, borderWidth: 1 },
  content: { marginTop: 12, paddingHorizontal: 4 },
  list: { padding: 16, paddingBottom: 32 },
});
