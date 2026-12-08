import React, { createContext, useContext, useState, useEffect, useMemo, ReactNode } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors, Spacing, BorderRadius, Shadows, Typography } from '@/constants/Theme';

export type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeContextValue {
  mode: ThemeMode;
  colors: typeof Colors;
  spacing: typeof Spacing;
  borderRadius: typeof BorderRadius;
  shadows: typeof Shadows;
  typography: typeof Typography;
  isDark: boolean;
  setMode: (mode: ThemeMode) => Promise<void>;
  toggleMode: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const THEME_STORAGE_KEY = '@fixmate_theme_mode';

const lightColors = {
  primary: '#1E3A8A',
  primaryDark: '#0F172A',
  primaryLight: '#3B82F6',
  accent: '#0284C7',
  accentLight: '#E0F2FE',
  success: '#10B981',
  successLight: '#D1FAE5',
  warning: '#F59E0B',
  warningLight: '#FEF3C7',
  danger: '#EF4444',
  dangerLight: '#FEE2E2',
  background: '#F8FAFC',
  surface: '#FFFFFF',
  card: '#FFFFFF',
  text: '#0F172A',
  textSecondary: '#64748B',
  textMuted: '#94A3B8',
  border: '#E2E8F0',
  borderDark: '#CBD5E1',
  divider: '#F1F5F9',
  tint: '#1E3A8A',
  overlay: 'rgba(15, 23, 42, 0.55)',
  inputBackground: '#F8FAFC',
  inputBorder: '#E2E8F0',
  modalBackdrop: 'rgba(15, 23, 42, 0.55)',
};

const darkColors = {
  primary: '#60A5FA',
  primaryDark: '#1E3A8A',
  primaryLight: '#93C5FD',
  accent: '#38BDF8',
  accentLight: '#0C4A6E',
  success: '#34D399',
  successLight: '#064E3B',
  warning: '#FBBF24',
  warningLight: '#78350F',
  danger: '#F87171',
  dangerLight: '#7F1D1D',
  background: '#0F172A',
  surface: '#1E293B',
  card: '#1E293B',
  text: '#F8FAFC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  border: '#334155',
  borderDark: '#475569',
  divider: '#1E293B',
  tint: '#60A5FA',
  overlay: 'rgba(0, 0, 0, 0.7)',
  inputBackground: '#1E293B',
  inputBorder: '#334155',
  modalBackdrop: 'rgba(0, 0, 0, 0.7)',
};

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>('system');
  const [isLoaded, setIsLoaded] = useState(false);
  const systemColorScheme = useRNColorScheme();

  useEffect(() => {
    const loadTheme = async () => {
      try {
        const stored = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (stored && (stored === 'light' || stored === 'dark' || stored === 'system')) {
          setModeState(stored as ThemeMode);
        }
      } catch (e) {
        console.warn('Failed to load theme:', e);
      } finally {
        setIsLoaded(true);
      }
    };
    loadTheme();
  }, []);

  const resolvedColorScheme = mode === 'system' ? systemColorScheme : mode;
  const isDark = resolvedColorScheme === 'dark';

  const colors = useMemo(() => (isDark ? darkColors : lightColors), [isDark]);

  const setMode = async (newMode: ThemeMode) => {
    setModeState(newMode);
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, newMode);
    } catch (e) {
      console.warn('Failed to save theme:', e);
    }
  };

  const toggleMode = async () => {
    const newMode = isDark ? 'light' : 'dark';
    await setMode(newMode);
  };

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      colors,
      spacing: Spacing,
      borderRadius: BorderRadius,
      shadows: Shadows,
      typography: Typography,
      isDark,
      setMode,
      toggleMode,
    }),
    [mode, colors, isDark]
  );

  if (!isLoaded) {
    return null;
  }

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

export function useColorScheme() {
  const { isDark } = useTheme();
  return isDark ? 'dark' : 'light';
}