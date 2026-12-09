import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { BorderRadius } from '@/constants/Theme';
import { useHaptics } from '@/hooks/useHaptics';

export interface SwipeActionConfig {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  onTrigger: () => void;
}

interface SwipeableActionRowProps {
  children: React.ReactNode;
  leftAction?: SwipeActionConfig;
  rightAction?: SwipeActionConfig;
  enabled?: boolean;
}

const THRESHOLD = 78;

export function SwipeableActionRow({
  children,
  leftAction,
  rightAction,
  enabled = true,
}: SwipeableActionRowProps) {
  const { mediumImpact } = useHaptics();
  const translateX = useSharedValue(0);
  const crossedThreshold = useSharedValue(false);

  const fireHaptic = () => {
    mediumImpact();
  };

  const pan = Gesture.Pan()
    .enabled(enabled)
    .activeOffsetX([-14, 14])
    .failOffsetY([-10, 10])
    .onUpdate((e) => {
      let nextX = e.translationX;
      if (!leftAction && nextX > 0) nextX = 0;
      if (!rightAction && nextX < 0) nextX = 0;
      nextX = Math.max(-130, Math.min(130, nextX));
      translateX.value = nextX;

      const isPast = Math.abs(nextX) >= THRESHOLD;
      if (isPast && !crossedThreshold.value) {
        crossedThreshold.value = true;
        runOnJS(fireHaptic)();
      } else if (!isPast && crossedThreshold.value) {
        crossedThreshold.value = false;
      }
    })
    .onEnd((e) => {
      if (leftAction && e.translationX >= THRESHOLD) {
        runOnJS(leftAction.onTrigger)();
      } else if (rightAction && e.translationX <= -THRESHOLD) {
        runOnJS(rightAction.onTrigger)();
      }
      crossedThreshold.value = false;
      translateX.value = withSpring(0, { damping: 18, stiffness: 220 });
    });

  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const leftHintStyle = useAnimatedStyle(() => ({
    opacity: translateX.value > 12 ? Math.min(1, translateX.value / THRESHOLD) : 0,
  }));

  const rightHintStyle = useAnimatedStyle(() => ({
    opacity: translateX.value < -12 ? Math.min(1, Math.abs(translateX.value) / THRESHOLD) : 0,
  }));

  if (!enabled || (!leftAction && !rightAction)) {
    return <>{children}</>;
  }

  return (
    <View style={styles.container}>
      {leftAction && (
        <Animated.View
          style={[
            styles.actionBackdrop,
            styles.leftBackdrop,
            { backgroundColor: leftAction.color },
            leftHintStyle,
          ]}
        >
          <Ionicons name={leftAction.icon} size={20} color="#FFFFFF" />
          <Text style={styles.actionText}>{leftAction.label}</Text>
        </Animated.View>
      )}

      {rightAction && (
        <Animated.View
          style={[
            styles.actionBackdrop,
            styles.rightBackdrop,
            { backgroundColor: rightAction.color },
            rightHintStyle,
          ]}
        >
          <Text style={styles.actionText}>{rightAction.label}</Text>
          <Ionicons name={rightAction.icon} size={20} color="#FFFFFF" />
        </Animated.View>
      )}

      <GestureDetector gesture={pan}>
        <Animated.View style={rowStyle}>{children}</Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: BorderRadius.lg,
  },
  actionBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    gap: 8,
    borderRadius: BorderRadius.lg,
  },
  leftBackdrop: {
    justifyContent: 'flex-start',
  },
  rightBackdrop: {
    justifyContent: 'flex-end',
  },
  actionText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
});
