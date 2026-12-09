import React, { useEffect } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Platform,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  FadeOut,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { BorderRadius, Shadows, Spacing } from '@/constants/Theme';
import { useTheme } from '@/context/ThemeContext';
import { useHaptics } from '@/hooks/useHaptics';

export interface SpotlightServiceItem {
  id: string;
  category: string;
  title: string;
  price: string;
  duration: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  provider_id?: string;
  provider_name?: string;
  isProviderAd?: boolean;
}

interface ServiceSpotlightModalProps {
  visible: boolean;
  service: SpotlightServiceItem | null;
  allServices: SpotlightServiceItem[];
  isSaved: boolean;
  onToggleSave: (serviceId: string) => void;
  onSelectService: (service: SpotlightServiceItem) => void;
  onBook: (service: SpotlightServiceItem) => void;
  onClose: () => void;
}

export function ServiceSpotlightModal({
  visible,
  service,
  allServices,
  isSaved,
  onToggleSave,
  onSelectService,
  onBook,
  onClose,
}: ServiceSpotlightModalProps) {
  const { colors, isDark } = useTheme();
  const { lightImpact, selection, success } = useHaptics();

  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const heartScale = useSharedValue(0);
  const heartOpacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      translateX.value = 0;
      translateY.value = 0;
    }
  }, [visible, service?.id, translateX, translateY]);

  if (!visible || !service) return null;

  const currentIdx = allServices.findIndex((s) => s.id === service.id);
  const hasPrev = currentIdx > 0;
  const hasNext = currentIdx >= 0 && currentIdx < allServices.length - 1;

  const goToAdjacent = (dir: -1 | 1) => {
    const nextIdx = currentIdx + dir;
    if (nextIdx >= 0 && nextIdx < allServices.length) {
      selection();
      onSelectService(allServices[nextIdx]);
    }
  };

  const triggerHeartPop = () => {
    success();
    onToggleSave(service.id);
    heartOpacity.value = 1;
    heartScale.value = withSequence(
      withSpring(1.25, { damping: 10, stiffness: 260 }),
      withTiming(0.95, { duration: 120 }),
      withTiming(0, { duration: 180 })
    );
    heartOpacity.value = withSequence(
      withTiming(1, { duration: 80 }),
      withTiming(1, { duration: 280 }),
      withTiming(0, { duration: 180 })
    );
  };

  const handleDismiss = () => {
    lightImpact();
    onClose();
  };

  const panGesture = Gesture.Pan()
    .onUpdate((e) => {
      if (Math.abs(e.translationY) > Math.abs(e.translationX)) {
        translateY.value = Math.max(-30, e.translationY);
      } else {
        translateX.value = e.translationX * 0.45;
      }
    })
    .onEnd((e) => {
      if (e.translationY > 95) {
        runOnJS(handleDismiss)();
        return;
      }
      if (e.translationX < -75 && hasNext) {
        translateX.value = withSpring(0);
        runOnJS(goToAdjacent)(1);
        return;
      }
      if (e.translationX > 75 && hasPrev) {
        translateX.value = withSpring(0);
        runOnJS(goToAdjacent)(-1);
        return;
      }
      translateX.value = withSpring(0, { damping: 18 });
      translateY.value = withSpring(0, { damping: 18 });
    });

  const doubleTapGesture = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      runOnJS(triggerHeartPop)();
    });

  const composedGesture = Gesture.Simultaneous(panGesture, doubleTapGesture);

  const cardAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      {
        scale: Math.max(0.88, 1 - Math.abs(translateY.value) / 900),
      },
    ],
  }));

  const heartAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: heartScale.value }],
    opacity: heartOpacity.value,
  }));

  const attributes = [
    { icon: 'flash-outline' as const, label: '45-Min Express', color: colors.primary },
    { icon: 'shield-checkmark-outline' as const, label: '15-Day Warranty', color: colors.success },
    { icon: 'receipt-outline' as const, label: 'Live Parts Approval', color: colors.accent },
    { icon: 'qr-code-outline' as const, label: 'CNIC + QR Verified', color: colors.warning },
  ];

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(150)} style={styles.overlay}>
        {Platform.OS === 'web' ? (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(15, 23, 42, 0.72)' }]} />
        ) : (
          <BlurView
            intensity={55}
            tint={isDark ? 'dark' : 'light'}
            style={StyleSheet.absoluteFill}
          />
        )}

        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={handleDismiss} />

        <GestureDetector gesture={composedGesture}>
          <Animated.View
            entering={ZoomIn.springify().damping(18).stiffness(220)}
            style={[
              styles.spotlightCard,
              Shadows.modal,
              { backgroundColor: colors.surface, borderColor: colors.border },
              cardAnimatedStyle,
            ]}
          >
            {/* Swipe Handle */}
            <View style={[styles.dragHandle, { backgroundColor: colors.borderDark }]} />

            {/* Top Header */}
            <View style={styles.headerRow}>
              <View style={[styles.categoryChip, { backgroundColor: colors.primaryLight }]}>
                <Ionicons name={service.icon} size={14} color={colors.primary} />
                <Text style={[styles.categoryChipText, { color: colors.primary }]}>
                  {service.category}
                </Text>
              </View>

              <View style={styles.headerActions}>
                <TouchableOpacity
                  onPress={() => {
                    lightImpact();
                    onToggleSave(service.id);
                  }}
                  style={[styles.iconCircle, { backgroundColor: colors.background }]}
                >
                  <Ionicons
                    name={isSaved ? 'heart' : 'heart-outline'}
                    size={20}
                    color={isSaved ? colors.danger : colors.textSecondary}
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleDismiss}
                  style={[styles.iconCircle, { backgroundColor: colors.background }]}
                >
                  <Ionicons name="close" size={20} color={colors.text} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Title & Description */}
            <Text style={[styles.title, { color: colors.text }]}>{service.title}</Text>
            <Text style={[styles.description, { color: colors.textSecondary }]}>
              {service.description}
            </Text>

            {/* Price + Duration Highlight */}
            <View
              style={[
                styles.priceBanner,
                { backgroundColor: colors.background, borderColor: colors.border },
              ]}
            >
              <View>
                <Text style={[styles.priceLabel, { color: colors.textSecondary }]}>
                  Transparent Starting Rate
                </Text>
                <Text style={[styles.priceValue, { color: colors.success }]}>{service.price}</Text>
              </View>
              <View style={[styles.durationBadge, { backgroundColor: colors.surface }]}>
                <Ionicons name="time-outline" size={14} color={colors.primary} />
                <Text style={[styles.durationText, { color: colors.text }]}>{service.duration}</Text>
              </View>
            </View>

            {/* Attributes & Tags Grid */}
            <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
              INCLUDED FIXMATE ATTRIBUTES
            </Text>
            <View style={styles.attrGrid}>
              {attributes.map((attr) => (
                <View
                  key={attr.label}
                  style={[
                    styles.attrPill,
                    { backgroundColor: colors.background, borderColor: colors.border },
                  ]}
                >
                  <Ionicons name={attr.icon} size={14} color={attr.color} />
                  <Text style={[styles.attrText, { color: colors.text }]}>{attr.label}</Text>
                </View>
              ))}
            </View>

            {/* Primary CTA */}
            <TouchableOpacity
              style={[styles.bookBtn, { backgroundColor: colors.primary }]}
              onPress={() => {
                lightImpact();
                onClose();
                onBook(service);
              }}
              activeOpacity={0.85}
            >
              <Ionicons name="flash" size={18} color="#FFFFFF" />
              <Text style={styles.bookBtnText}>Book Now • Express or Get Bids</Text>
            </TouchableOpacity>

            {/* Navigation & Gesture Hint */}
            <View style={styles.footerNav}>
              <TouchableOpacity
                disabled={!hasPrev}
                onPress={() => goToAdjacent(-1)}
                style={[styles.navArrow, !hasPrev && { opacity: 0.3 }]}
              >
                <Ionicons name="chevron-back" size={18} color={colors.text} />
              </TouchableOpacity>
              <Text style={[styles.hintText, { color: colors.textMuted }]}>
                Swipe ◀ ▶ ads • Double-tap ♥ • Swipe ▼ close
              </Text>
              <TouchableOpacity
                disabled={!hasNext}
                onPress={() => goToAdjacent(1)}
                style={[styles.navArrow, !hasNext && { opacity: 0.3 }]}
              >
                <Ionicons name="chevron-forward" size={18} color={colors.text} />
              </TouchableOpacity>
            </View>

            {/* Instagram Double-Tap Heart Overlay */}
            <Animated.View pointerEvents="none" style={[styles.heartOverlay, heartAnimatedStyle]}>
              <Ionicons name="heart" size={84} color="#EF4444" />
            </Animated.View>
          </Animated.View>
        </GestureDetector>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.md,
  },
  spotlightCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    padding: Spacing.lg,
    position: 'relative',
    overflow: 'hidden',
  },
  dragHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: Spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
  },
  categoryChipText: {
    fontSize: 12,
    fontWeight: '800',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 6,
  },
  description: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: Spacing.md,
  },
  priceBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    marginBottom: Spacing.md,
  },
  priceLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  priceValue: {
    fontSize: 22,
    fontWeight: '800',
    marginTop: 2,
  },
  durationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
  },
  durationText: {
    fontSize: 12,
    fontWeight: '700',
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    marginBottom: 8,
  },
  attrGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: Spacing.lg,
  },
  attrPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  attrText: {
    fontSize: 12,
    fontWeight: '700',
  },
  bookBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: BorderRadius.md,
  },
  bookBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  footerNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.md,
  },
  navArrow: {
    padding: 4,
  },
  hintText: {
    fontSize: 11,
    fontWeight: '600',
  },
  heartOverlay: {
    position: 'absolute',
    top: '38%',
    alignSelf: 'center',
  },
});
