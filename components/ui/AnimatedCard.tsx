import React, { forwardRef, useRef } from 'react';
import { Animated, StyleProp, TouchableOpacity, TouchableOpacityProps, View, ViewStyle } from 'react-native';

interface AnimatedCardProps extends Omit<ViewStyle, 'children'> {
  children: React.ReactNode;
  onPress?: () => void;
  pressScale?: number;
  pressDuration?: number;
  style?: StyleProp<ViewStyle>;
}

export const AnimatedCard = forwardRef<View, AnimatedCardProps>(
  ({ children, onPress, pressScale = 0.98, style, ...props }, ref) => {
    const scale = useRef(new Animated.Value(1)).current;
    const content = <Animated.View ref={ref as any} style={[{ borderRadius: 12, transform: [{ scale }] }, style]} {...props}>{children}</Animated.View>;
    if (!onPress) return content;
    return <TouchableOpacity activeOpacity={1} onPressIn={() => Animated.spring(scale, { toValue: pressScale, useNativeDriver: true }).start()} onPressOut={() => Animated.spring(scale, { toValue: 1, useNativeDriver: true }).start()} onPress={onPress}>{content}</TouchableOpacity>;
  }
);
AnimatedCard.displayName = 'AnimatedCard';

interface AnimatedPressableProps extends TouchableOpacityProps {
  pressScale?: number;
  pressOpacity?: number;
  hapticFeedback?: boolean;
}

export const AnimatedPressable = forwardRef<View, AnimatedPressableProps>(
  ({ children, pressScale = 0.96, pressOpacity = 0.85, style, ...props }, ref) => {
    const scale = useRef(new Animated.Value(1)).current;
    const animateTo = (value: number) => Animated.spring(scale, { toValue: value, useNativeDriver: true, speed: 30, bounciness: 4 }).start();
    return (
      <Animated.View ref={ref as any} style={[{ transform: [{ scale }] }, style as StyleProp<ViewStyle>]}>
        <TouchableOpacity
          {...props}
          activeOpacity={pressOpacity}
          onPressIn={(event) => { animateTo(pressScale); props.onPressIn?.(event); }}
          onPressOut={(event) => { animateTo(1); props.onPressOut?.(event); }}
        >{children}</TouchableOpacity>
      </Animated.View>
    );
  }
);
AnimatedPressable.displayName = 'AnimatedPressable';

export function useStaggeredAnimation(_index: number, _baseDelay = 50) {
  return { animatedStyle: {}, start: () => undefined };
}
