import { useState, useEffect, useCallback } from 'react';
import { ThemeMode, ResolvedTheme, applyTheme } from '../utils/theme';

export function useTheme() {
  const [theme] = useState<ThemeMode>('light');
  const [resolvedTheme] = useState<ResolvedTheme>('light');

  // Enforce light theme on mount
  useEffect(() => {
    applyTheme('light');
  }, []);

  const setTheme = useCallback((_newTheme?: ThemeMode) => {
    applyTheme('light');
  }, []);

  return {
    theme: 'light' as ThemeMode,
    resolvedTheme: 'light' as ResolvedTheme,
    setTheme,
    isDark: false,
  };
}
