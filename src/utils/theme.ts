export type ThemeMode = 'light' | 'system' | 'dark';
export type ResolvedTheme = 'light';

export const THEME_STORAGE_KEY = 'gc_cafm_theme_mode';

export function getSystemTheme(): ResolvedTheme {
  return 'light';
}

export function getStoredTheme(): ThemeMode {
  return 'light';
}

export function applyTheme(_mode?: ThemeMode): ResolvedTheme {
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
    // ignore
  }
  return applyTheme('light');
}
