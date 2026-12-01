/**
 * Bachat Color Tokens
 * Clean Obsidian & Graphite FinTech Palette for Shrestha Services
 */

const tintColorLight = '#16A34A';
const tintColorDark = '#F5F6F8';

export const Palette = {
  // Neutral obsidian & matte graphite surfaces
  canvasDark: '#090A0D',
  cardDark: '#13151A',
  cardDarkHover: '#1C1F27',
  surfaceElevated: '#1C1F27',
  borderDark: '#262A34',
  borderDarkLight: '#363C4A',

  // Light Theme Canvas
  canvasLight: '#F4F5F7',
  cardLight: '#FFFFFF',
  cardLightHover: '#F1F3F6',
  borderLight: '#E2E5EC',

  // Restrained Financial Semantics
  emerald: '#22C55E',
  mint: '#4ADE80',
  emeraldMuted: 'rgba(34, 197, 94, 0.13)',
  emeraldDark: '#16A34A',

  indigo: '#3B82F6',
  indigoMuted: 'rgba(59, 130, 246, 0.13)',

  amber: '#F59E0B',
  amberMuted: 'rgba(245, 158, 11, 0.13)',

  rose: '#EF4444',
  roseMuted: 'rgba(239, 68, 68, 0.13)',

  // Typography
  textPrimaryDark: '#F5F6F8',
  textSecondaryDark: '#B3BAC6',
  textMutedDark: '#848C9C',

  textPrimaryLight: '#111827',
  textSecondaryLight: '#4B5563',
  textMutedLight: '#6B7280',
};

export default {
  light: {
    text: Palette.textPrimaryLight,
    textSecondary: Palette.textSecondaryLight,
    textMuted: Palette.textMutedLight,
    background: Palette.canvasLight,
    card: Palette.cardLight,
    cardHover: Palette.cardLightHover,
    border: Palette.borderLight,
    tint: tintColorLight,
    tabIconDefault: '#9CA3AF',
    tabIconSelected: tintColorLight,
    income: Palette.emeraldDark,
    expense: Palette.rose,
    pending: Palette.amber,
    overdue: Palette.rose,
  },
  dark: {
    text: Palette.textPrimaryDark,
    textSecondary: Palette.textSecondaryDark,
    textMuted: Palette.textMutedDark,
    background: Palette.canvasDark,
    card: Palette.cardDark,
    cardHover: Palette.cardDarkHover,
    border: Palette.borderDark,
    tint: tintColorDark,
    tabIconDefault: '#848C9C',
    tabIconSelected: tintColorDark,
    income: Palette.emerald,
    expense: Palette.rose,
    pending: Palette.amber,
    overdue: Palette.rose,
  },
};
