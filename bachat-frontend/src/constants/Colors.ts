/**
 * Bachat FinTech Minimalist Color Tokens
 * Tailored for Shrestha Services Executive Financial Suite
 */

const tintColorLight = '#168A65';
const tintColorDark = '#2BA879';

export const Palette = {
  // Deep midnight navy & dark surfaces
  canvasDark: '#101820',
  cardDark: '#18232D',
  cardDarkHover: '#202D38',
  surfaceElevated: '#202D38',
  borderDark: '#2C3944',
  borderDarkLight: '#3A4B57',

  // Light Theme Canvas
  canvasLight: '#F4F7F6',
  cardLight: '#FFFFFF',
  cardLightHover: '#F1F5F9',
  borderLight: '#E2E8F0',

  // Financial Semantics & Accents
  emerald: '#168A65',
  mint: '#8ED6B5',
  emeraldMuted: 'rgba(22, 138, 101, 0.14)',
  emeraldDark: '#168A65',

  indigo: '#6366F1',
  indigoMuted: 'rgba(99, 102, 241, 0.12)',

  amber: '#F59E0B',
  amberMuted: 'rgba(245, 158, 11, 0.12)',

  rose: '#C94C4C',
  roseMuted: 'rgba(201, 76, 76, 0.13)',

  // Typography
  textPrimaryDark: '#F4F6F8',
  textSecondaryDark: '#A6B0BA',
  textMutedDark: '#788591',

  textPrimaryLight: '#0F172A',
  textSecondaryLight: '#475569',
  textMutedLight: '#94A3B8',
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
    tabIconDefault: '#94A3B8',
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
    tabIconDefault: '#64748B',
    tabIconSelected: tintColorDark,
    income: Palette.emerald,
    expense: Palette.rose,
    pending: Palette.amber,
    overdue: Palette.rose,
  },
};
