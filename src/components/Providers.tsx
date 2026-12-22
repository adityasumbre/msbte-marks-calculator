'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  loadLanguage,
  loadTheme,
  saveLanguage,
  saveTheme,
  type LanguageCode,
  type ThemePreference,
} from '@/lib/storage';
import { translate, type Language, type TranslationKey } from '@/lib/translations';

interface LanguageContextValue {
  language: Language;
  hydrated: boolean;
  setLanguage: (language: Language) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

interface ThemeContextValue {
  theme: ThemePreference;
  hydrated: boolean;
  setTheme: (theme: ThemePreference) => void;
  cycleTheme: () => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);
const ThemeContext = createContext<ThemeContextValue | null>(null);

const THEME_CYCLE: ThemePreference[] = ['light', 'dark', 'system'];

function applyThemeClass(theme: ThemePreference): void {
  if (typeof document === 'undefined') return;
  const prefersDark =
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = theme === 'dark' || (theme === 'system' && prefersDark);
  document.documentElement.classList.toggle('dark', isDark);
}

export function Providers({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>('en');
  const [theme, setThemeState] = useState<ThemePreference>('light');
  const [hydrated, setHydrated] = useState(false);

  // Load persisted preferences once after hydration (SSR always renders defaults).
  useEffect(() => {
    const storedLanguage = loadLanguage();
    const storedTheme = loadTheme();
    setLanguageState(storedLanguage);
    setThemeState(storedTheme);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.lang = language === 'mr' ? 'mr' : 'en';
    document.documentElement.dataset.lang = language;
  }, [language, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    applyThemeClass(theme);
    if (theme !== 'system' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyThemeClass('system');
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [theme, hydrated]);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
    saveLanguage(next as LanguageCode);
  }, []);

  const setTheme = useCallback((next: ThemePreference) => {
    setThemeState(next);
    saveTheme(next);
  }, []);

  const cycleTheme = useCallback(() => {
    setThemeState((current) => {
      const next = THEME_CYCLE[(THEME_CYCLE.indexOf(current) + 1) % THEME_CYCLE.length];
      saveTheme(next);
      return next;
    });
  }, []);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) => translate(language, key, vars),
    [language],
  );

  const languageValue = useMemo<LanguageContextValue>(
    () => ({ language, hydrated, setLanguage, t }),
    [language, hydrated, setLanguage, t],
  );

  const themeValue = useMemo<ThemeContextValue>(
    () => ({ theme, hydrated, setTheme, cycleTheme }),
    [theme, hydrated, setTheme, cycleTheme],
  );

  return (
    <ThemeContext.Provider value={themeValue}>
      <LanguageContext.Provider value={languageValue}>{children}</LanguageContext.Provider>
    </ThemeContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside <Providers>.');
  return ctx;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <Providers>.');
  return ctx;
}
