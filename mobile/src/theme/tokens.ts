/** Design tokens — PlayArena_Project_Overview.md §11. Light theme only. */
export const colors = {
  ink: '#0B1220',
  ink2: '#344054',
  muted: '#667085',
  muted2: '#98A2B3',
  line: '#EAECF0',
  line2: '#D0D5DD', // filled input borders (screen 5)
  bg: '#FFFFFF',
  bg2: '#F2F4F7',
  bg3: '#F9FAFB',
  primary: '#1D4ED8',
  primary900: '#1E3A8A',
  primary50: '#EEF2FF',
  primary200: '#C7D2FE',
  success: '#067647',
  successBg: '#ECFDF3',
  warning: '#B54708',
  warningBg: '#FFFAEB',
  error: '#D92D20',
  errorBg: '#FEF3F2',
  accent: '#F79009',
  disabledBg: '#E4E7EC',
  scrim: 'rgba(11, 18, 32, 0.45)',
  white: '#FFFFFF',
} as const;

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
} as const;

/** Horizontal page gutter used on every screen. */
export const gutter = spacing.lg;

export const radius = {
  sm: 10,
  md: 12,
  lg: 14,
  xl: 16,
  sheet: 24,
  hero: 22,
  pill: 999,
} as const;

export const sizes = {
  button: 56,
  input: 56,
  iconButton: 44,
  otpBox: 58,
} as const;
