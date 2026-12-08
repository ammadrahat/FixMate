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
  primary: '#3B82F6',
  primaryDark: '#1D4ED8',
  primaryLight: '#60A5FA',
  accent: '#38BDF8',
  accentLight: '#0369A1',
  success: '#10B981',
  successLight: '#065F46',
  warning: '#F59E0B',
  warningLight: '#78350F',
  danger: '#EF4444',
  dangerLight: '#991B1B',
  background: '#090D16',
  surface: '#111827',
  card: '#1F2937',
  text: '#F9FAFB',
  textSecondary: '#9CA3AF',
  textMuted: '#6B7280',
  border: '#374151',
  borderDark: '#4B5563',
  divider: '#1F2937',
  tint: '#3B82F6',
  overlay: 'rgba(0, 0, 0, 0.8)',
  inputBackground: '#1F2937',
  inputBorder: '#374151',
  modalBackdrop: 'rgba(0, 0, 0, 0.8)',
};

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>('dark');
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

  const resolvedColorScheme = mode === 'system' ? systemColorScheme || 'dark' : mode;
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