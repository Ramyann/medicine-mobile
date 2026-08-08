import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { secureStorage } from './secure-storage';

/**
 * Clinical brand palette shared with the PharmaFlow web dashboard:
 * teal primary, deep navy ink, and one unambiguous colour per operational
 * state so a representative can read stock risk at a glance in daylight.
 */

export type ThemeMode = 'light' | 'dark' | 'system';

export type Palette = {
  scheme: 'light' | 'dark';
  background: string;
  surface: string;
  surfaceAlt: string;
  surfaceSunken: string;
  text: string;
  textMuted: string;
  textFaint: string;
  border: string;
  borderStrong: string;
  brand: string;
  brandSoft: string;
  brandContrast: string;
  navy: string;
  navyText: string;
  navyMuted: string;
  success: string;
  successSoft: string;
  info: string;
  infoSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  overlay: string;
};

const light: Palette = {
  scheme: 'light',
  background: '#F3F7F9',
  surface: '#FFFFFF',
  surfaceAlt: '#EDF2F5',
  surfaceSunken: '#E7EEF2',
  text: '#1C2836',
  textMuted: '#5C6B7C',
  textFaint: '#8493A4',
  border: '#DCE4EA',
  borderStrong: '#C6D2DB',
  brand: '#0E7C86',
  brandSoft: '#E2F1F2',
  brandContrast: '#FFFFFF',
  navy: '#1D2A3A',
  navyText: '#F4F7F9',
  navyMuted: '#9FB0C0',
  success: '#0F7A57',
  successSoft: '#E4F4EC',
  info: '#2A62C4',
  infoSoft: '#E8EFFB',
  warning: '#8F5C10',
  warningSoft: '#FBF1DF',
  danger: '#B32318',
  dangerSoft: '#FCEBE9',
  overlay: 'rgba(15, 23, 33, 0.45)',
};

const dark: Palette = {
  scheme: 'dark',
  background: '#111925',
  surface: '#1A2431',
  surfaceAlt: '#222E3C',
  surfaceSunken: '#0D141D',
  text: '#F1F5F8',
  textMuted: '#9CACBD',
  textFaint: '#7A8B9D',
  border: 'rgba(255,255,255,0.10)',
  borderStrong: 'rgba(255,255,255,0.18)',
  brand: '#4FC2C9',
  brandSoft: '#183B41',
  brandContrast: '#0B1A1D',
  navy: '#16202C',
  navyText: '#F1F5F8',
  navyMuted: '#93A4B6',
  success: '#4FD0A2',
  successSoft: '#14332A',
  info: '#7BA9F7',
  infoSoft: '#17263D',
  warning: '#E8B368',
  warningSoft: '#33280F',
  danger: '#F2867B',
  dangerSoft: '#3A1A17',
  overlay: 'rgba(0, 0, 0, 0.6)',
};

export const radius = { sm: 8, md: 10, lg: 14, xl: 18, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };

const MODE_KEY = 'pharmaflow_theme_mode';

type ThemeContextValue = {
  palette: Palette;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  palette: light,
  mode: 'system',
  setMode: () => undefined,
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    let active = true;
    void secureStorage.getItem(MODE_KEY).then((stored) => {
      if (active && (stored === 'light' || stored === 'dark' || stored === 'system')) {
        setModeState(stored);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    void secureStorage.setItem(MODE_KEY, next);
  }, []);

  const value = useMemo(() => {
    const scheme = mode === 'system' ? (system ?? 'light') : mode;
    return { palette: scheme === 'dark' ? dark : light, mode, setMode };
  }, [mode, system, setMode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

/** Days until an expiry date; negative once the batch has expired. */
export function daysUntil(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return Number.POSITIVE_INFINITY;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return Math.round((date.getTime() - start.getTime()) / 86400000);
}

export type Tone = 'neutral' | 'brand' | 'success' | 'info' | 'warning' | 'danger';

export function expiryTone(expiryDate: string): Tone {
  const days = daysUntil(expiryDate);
  if (days < 0) return 'danger';
  if (days <= 30) return 'danger';
  if (days <= 90) return 'warning';
  return 'success';
}

export function expiryLabel(expiryDate: string) {
  const days = daysUntil(expiryDate);
  if (days < 0) return 'Expired';
  if (days > 900) return 'In date';
  return `${days}d left`;
}

export function toneColors(palette: Palette, tone: Tone) {
  switch (tone) {
    case 'brand':
      return { fg: palette.brand, bg: palette.brandSoft };
    case 'success':
      return { fg: palette.success, bg: palette.successSoft };
    case 'info':
      return { fg: palette.info, bg: palette.infoSoft };
    case 'warning':
      return { fg: palette.warning, bg: palette.warningSoft };
    case 'danger':
      return { fg: palette.danger, bg: palette.dangerSoft };
    default:
      return { fg: palette.textMuted, bg: palette.surfaceAlt };
  }
}

export const money = (value: number) => `IQD ${Math.round(value).toLocaleString()}`;

/**
 * Mirrors OMNIPOTENT_ROLES in the API: super_admin satisfies every permission,
 * so it must never be excluded by a role list here either.
 */
export function hasFullAccess(role: string) {
  return role === 'super_admin';
}

export function can(role: string, allowed: string[]) {
  return hasFullAccess(role) || allowed.includes(role);
}
