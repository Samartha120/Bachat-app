import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { TRANSLATIONS, AppLanguage, TranslationKeys } from '@/constants/Translations';

export type ThemeMode = 'dark' | 'light';

export interface AppThemeColors {
  canvas: string;
  surface: string;
  elevated: string;
  elevatedSoft: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  actionPrimary: string;
  actionPrimaryText: string;
  primary: string;
  primaryBright: string;
  mint: string;
  primaryWash: string;
  success: string;
  warning: string;
  error: string;
  info: string;
  dangerWash: string;
  warningWash: string;
  infoWash: string;
  overlay: string;
  chartGrid: string;
  pointerStrip: string;
}

export const DARK_THEME: AppThemeColors = {
  canvas: '#090A0D',
  surface: '#13151A',
  elevated: '#1C1F27',
  elevatedSoft: '#171A21',
  border: '#262A34',
  borderStrong: '#363C4A',
  text: '#F5F6F8',
  textSecondary: '#B3BAC6',
  textMuted: '#848C9C',
  actionPrimary: '#F5F6F8',
  actionPrimaryText: '#090A0D',
  primary: '#16A34A',
  primaryBright: '#22C55E',
  mint: '#4ADE80',
  primaryWash: 'rgba(34, 197, 94, 0.13)',
  success: '#22C55E',
  warning: '#F59E0B',
  error: '#EF4444',
  info: '#3B82F6',
  dangerWash: 'rgba(239, 68, 68, 0.13)',
  warningWash: 'rgba(245, 158, 11, 0.13)',
  infoWash: 'rgba(59, 130, 246, 0.13)',
  overlay: 'rgba(4, 5, 7, 0.82)',
  chartGrid: 'rgba(255, 255, 255, 0.07)',
  pointerStrip: 'rgba(245, 246, 248, 0.28)',
};

export const LIGHT_THEME: AppThemeColors = {
  canvas: '#F4F5F7',
  surface: '#FFFFFF',
  elevated: '#EEF0F4',
  elevatedSoft: '#F8F9FB',
  border: '#E2E5EB',
  borderStrong: '#CBD2DC',
  text: '#111827',
  textSecondary: '#4B5563',
  textMuted: '#6B7280',
  actionPrimary: '#111827',
  actionPrimaryText: '#FFFFFF',
  primary: '#15803D',
  primaryBright: '#16A34A',
  mint: '#16A34A',
  primaryWash: 'rgba(22, 163, 74, 0.10)',
  success: '#15803D',
  warning: '#D97706',
  error: '#DC2626',
  info: '#2563EB',
  dangerWash: 'rgba(220, 38, 38, 0.10)',
  warningWash: 'rgba(217, 119, 6, 0.10)',
  infoWash: 'rgba(37, 99, 235, 0.10)',
  overlay: 'rgba(15, 23, 42, 0.55)',
  chartGrid: 'rgba(17, 24, 39, 0.08)',
  pointerStrip: 'rgba(17, 24, 39, 0.28)',
};

const THEME_STORAGE_KEY = 'bachat_pref_theme';
const LANG_STORAGE_KEY = 'bachat_pref_lang';

async function getPref(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function savePref(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      localStorage.setItem(key, value);
    } catch {}
    return;
  }
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {}
}

interface PreferencesContextType {
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  colors: AppThemeColors;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: (key: TranslationKeys) => string;
}

const PreferencesContext = createContext<PreferencesContextType | undefined>(undefined);

export const PreferencesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [themeMode, setThemeModeState] = useState<ThemeMode>('dark');
  const [language, setLanguageState] = useState<AppLanguage>('en');

  useEffect(() => {
    (async () => {
      const savedTheme = await getPref(THEME_STORAGE_KEY);
      if (savedTheme === 'light' || savedTheme === 'dark') {
        setThemeModeState(savedTheme);
      }
      const savedLang = await getPref(LANG_STORAGE_KEY);
      if (savedLang === 'en' || savedLang === 'ne') {
        setLanguageState(savedLang);
      }
    })();
  }, []);

  const setThemeMode = (mode: ThemeMode) => {
    setThemeModeState(mode);
    savePref(THEME_STORAGE_KEY, mode);
  };

  const toggleTheme = () => {
    setThemeMode(themeMode === 'dark' ? 'light' : 'dark');
  };

  const setLanguage = (lang: AppLanguage) => {
    setLanguageState(lang);
    savePref(LANG_STORAGE_KEY, lang);
  };

  const colors = useMemo(
    () => (themeMode === 'light' ? LIGHT_THEME : DARK_THEME),
    [themeMode]
  );

  const t = (key: TranslationKeys): string => {
    return TRANSLATIONS[language][key] ?? TRANSLATIONS.en[key];
  };

  return (
    <PreferencesContext.Provider
      value={{
        themeMode,
        setThemeMode,
        toggleTheme,
        colors,
        language,
        setLanguage,
        t,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
};

export const usePreferences = () => {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences must be used within PreferencesProvider');
  }
  return ctx;
};
