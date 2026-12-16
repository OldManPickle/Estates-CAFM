export type ThemeMode = 'light' | 'system' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'jam_college_theme_mode';

export function getSystemTheme(): ResolvedTheme {
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

export function getStoredTheme(): ThemeMode {
  return 'light';
}

export function resolveTheme(_mode: ThemeMode): ResolvedTheme {
  return 'light';
}

export function applyTheme(_mode: ThemeMode = 'light'): ResolvedTheme {
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.classList.remove('dark');
    root.style.colorScheme = 'light';
  }
  return 'light';
}

export function setStoredTheme(_mode: ThemeMode = 'light'): ResolvedTheme {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
  } catch {
    // ignore storage access issues
  }
  return applyTheme('light');
}
