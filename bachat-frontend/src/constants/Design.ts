import { Platform } from 'react-native';

/**
 * Bachat — Executive Financial Design System
 * Clean matte obsidian & graphite palette with restrained semantic accents.
 */
export const Design = {
  color: {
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
  },
  space: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 28,
  },
  radius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    pill: 999,
  },
  control: {
    height: 50,
    compactHeight: 42,
    minTouch: 44,
  },
  type: {
    screenTitle: 24,
    section: 16,
    body: 15,
    caption: 13,
    label: 12,
  },
  shadow: Platform.select({
    ios: {
      shadowColor: '#000000',
      shadowOpacity: 0.18,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
    },
    android: { elevation: 3 },
    default: {},
  }),
} as const;

export const ScreenMetrics = {
  horizontal: 20,
  contentBottom: 40,
};

export type SemanticTone = 'success' | 'warning' | 'error' | 'info';

export const toneColor = (tone: SemanticTone) => Design.color[tone];
