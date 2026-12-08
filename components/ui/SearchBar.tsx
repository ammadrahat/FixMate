import React, { useState, useEffect, useCallback, forwardRef } from 'react';
import { View, TextInput, StyleSheet, ScrollView, TouchableOpacity, Text } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withSpring } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { useHaptics } from '@/hooks/useHaptics';

interface SearchBarProps {
  placeholder?: string;
  value: string;
  onChangeText: (text: string) => void;
  onSubmit?: (text: string) => void;
  recentSearches?: string[];
  onRecentPress?: (text: string) => void;
  debounceMs?: number;
  style?: any;
  showFilter?: boolean;
  onFilterPress?: () => void;
  filterLabel?: string;
}

export const SearchBar = forwardRef<{ focus: () => void; clear: () => void }, SearchBarProps>(
  ({
    placeholder = 'Search...',
    value,
    onChangeText,
    onSubmit,
    recentSearches = [],
    onRecentPress,
    debounceMs = 300,
    style,
    showFilter = false,
    onFilterPress,
    filterLabel = 'Filters',
  }, ref) => {
    const { colors, isDark } = useTheme();
    const { lightImpact } = useHaptics();

    const [internalValue, setInternalValue] = useState(value);
    const [showRecent, setShowRecent] = useState(false);
    const [focused, setFocused] = useState(false);

    const containerHeight = useSharedValue(0);
    const containerOpacity = useSharedValue(0);
    const inputScale = useSharedValue(1);
    const inputBorderColor = useSharedValue(colors.border);

    const animatedContainerStyle = useAnimatedStyle(() => ({
      height: containerHeight.value,
      opacity: containerOpacity.value,
    }));

    const animatedInputStyle = useAnimatedStyle(() => ({
      transform: [{ scale: inputScale.value }],
      borderColor: inputBorderColor.value,
    }));

    useEffect(() => {
      setInternalValue(value);
    }, [value]);

    useEffect(() => {
      inputBorderColor.value = withTiming(focused ? colors.primary : colors.border, { duration: 150 });
    }, [focused, colors.primary, colors.border]);

    useEffect(() => {
      if (focused && recentSearches.length > 0) {
        containerHeight.value = withSpring(Math.min(recentSearches.length * 40 + 60, 200), { damping: 20 });
        containerOpacity.value = withTiming(1, { duration: 200 });
      } else {
        containerHeight.value = withSpring(0, { damping: 20 });
        containerOpacity.value = withTiming(0, { duration: 150 });
      }
    }, [focused, recentSearches]);

    const handleChangeText = useCallback((text: string) => {
      setInternalValue(text);
      const timer = setTimeout(() => {
        onChangeText(text);
      }, debounceMs);
      return () => clearTimeout(timer);
    }, [onChangeText, debounceMs]);

    const handleFocus = () => {
      setFocused(true);
      inputScale.value = withSpring(1.01, { damping: 15 });
      inputBorderColor.value = withTiming(colors.primary, { duration: 150 });
    };

    const handleBlur = () => {
      setTimeout(() => setFocused(false), 200);
      inputScale.value = withSpring(1, { damping: 15 });
      inputBorderColor.value = withTiming(colors.border, { duration: 150 });
    };

    const handleClear = () => {
      lightImpact();
      setInternalValue('');
      onChangeText('');
    };

    const handleRecentPress = (text: string) => {
      lightImpact();
      setInternalValue(text);
      onChangeText(text);
      onRecentPress?.(text);
      setFocused(false);
    };

    const focus = () => {
      (ref as any)?.current?.focus?.();
    };

    const clear = () => {
      handleClear();
    };

    React.useImperativeHandle(ref, () => ({ focus, clear }));

    return (
      <View style={[styles.container, style]}>
        <View style={[styles.inputWrapper, { backgroundColor: colors.inputBackground, borderColor: focused ? colors.primary : colors.inputBorder }]}>
          <Ionicons
            name="search"
            size={20}
            color={focused ? colors.primary : colors.textMuted}
            style={styles.icon}
          />
          <TextInput
            ref={ref as any}
            placeholder={placeholder}
            placeholderTextColor={colors.textMuted}
            value={internalValue}
            onChangeText={handleChangeText}
            onFocus={handleFocus}
            onBlur={handleBlur}
            onSubmitEditing={onSubmit ? () => onSubmit(internalValue) : undefined}
            style={[
              styles.input,
              animatedInputStyle as any,
              { color: colors.text, backgroundColor: 'transparent' },
            ]}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {internalValue && (
            <TouchableOpacity onPress={handleClear} style={styles.clearBtn} activeOpacity={0.7}>
              <Ionicons name="close-circle" size={20} color={colors.textMuted} />
            </TouchableOpacity>
          )}
          {showFilter && (
            <TouchableOpacity onPress={onFilterPress} style={styles.filterBtn} activeOpacity={0.7}>
              <Ionicons name="funnel-outline" size={20} color={focused ? colors.primary : colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        <Animated.View
          style={[
            styles.recentContainer,
            { backgroundColor: colors.surface, borderColor: colors.border },
            animatedContainerStyle,
          ]}
          pointerEvents={focused ? 'auto' : 'none'}
        >
          {focused && recentSearches.length > 0 && (
            <View style={styles.recentContent}>
              <View style={styles.recentHeader}>
                <Text style={[styles.recentLabel, { color: colors.textSecondary }]}>Recent searches</Text>
                {recentSearches.length > 0 && (
                  <TouchableOpacity onPress={() => {}} style={styles.clearRecentBtn}>
                    <Text style={[styles.clearRecentText, { color: colors.primary }]}>Clear</Text>
                  </TouchableOpacity>
                )}
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recentChips}>
                {recentSearches.map((search, index) => (
                  <TouchableOpacity
                    key={`${search}-${index}`}
                    onPress={() => handleRecentPress(search)}
                    style={[styles.recentChip, { backgroundColor: colors.background, borderColor: colors.border }]}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="time-outline" size={14} color={colors.textMuted} style={{ marginRight: 6 }} />
                    <Text style={[styles.recentChipText, { color: colors.text }]}>{search}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
        </Animated.View>
      </View>
    );
  }
);

SearchBar.displayName = 'SearchBar';

const styles = StyleSheet.create({
  container: {},
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
  },
  input: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 0,
    marginHorizontal: 8,
  },
  icon: {
    marginLeft: 4,
  },
  clearBtn: {
    padding: 4,
    marginRight: 4,
  },
  filterBtn: {
    padding: 4,
    marginLeft: 4,
  },
  recentContainer: {
    position: 'absolute',
    top: 52,
    left: 0,
    right: 0,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    zIndex: 100,
  },
  recentContent: {
    padding: 12,
  },
  recentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  recentLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  clearRecentBtn: {
    padding: 4,
  },
  clearRecentText: {
    fontSize: 12,
    fontWeight: '600',
  },
  recentChips: {
    gap: 8,
  },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  recentChipText: {
    fontSize: 13,
  },
});