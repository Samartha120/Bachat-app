import { Platform } from 'react-native';

export const Design = {
  color: {
    canvas: '#101820',
    surface: '#18232D',
    elevated: '#202D38',
    elevatedSoft: '#1C2933',
    border: '#2C3944',
    borderStrong: '#3A4B57',
    text: '#F4F6F8',
    textSecondary: '#A6B0BA',
    textMuted: '#788591',
    primary: '#168A65',
    primaryBright: '#2BA879',
    mint: '#8ED6B5',
    primaryWash: 'rgba(22, 138, 101, 0.14)',
    success: '#168A65',
    warning: '#D99A36',
    error: '#C94C4C',
    info: '#5D8FE8',
    dangerWash: 'rgba(201, 76, 76, 0.13)',
    warningWash: 'rgba(217, 154, 54, 0.13)',
    infoWash: 'rgba(93, 143, 232, 0.13)',
    overlay: 'rgba(5, 10, 14, 0.78)',
  },
  space: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    xxl: 32,
  },
  radius: {
    sm: 6,
    md: 10,
    lg: 14,
    xl: 18,
    pill: 999,
  },
  control: {
    height: 46,
    compactHeight: 38,
    minTouch: 44,
  },
  type: {
    screenTitle: 24,
    section: 16,
    body: 14,
    caption: 12,
    label: 10,
  },
  shadow: Platform.select({
    ios: { shadowColor: '#000000', shadowOpacity: 0.22, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } },
    android: { elevation: 4 },
    default: {},
  }),
} as const;

export const ScreenMetrics = {
  horizontal: Design.space.lg,
  contentBottom: 40,
};

export type SemanticTone = 'success' | 'warning' | 'error' | 'info';

export const toneColor = (tone: SemanticTone) => Design.color[tone];
