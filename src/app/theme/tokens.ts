export const lightColors = {
  primary: '#059669', // Tallyo Emerald 600
  primaryDeep: '#047857', // Emerald 700
  teal: '#0F766E', // Teal 700 (Hero gradient end)
  emeraldSoft: '#ECFDF5', // Emerald 50
  emeraldLight: '#D1FAE5', // Emerald 100
  violet: '#7C3AED', // Violet 600 (AI Intelligence accent)
  violetDeep: '#6D28D9', // Violet 700
  violetSoft: '#F5F3FF', // Violet 50
  amber: '#F59E0B', // Amber 500
  amberSoft: '#FFFBEB', // Amber 50
  sky: '#0EA5E9', // Sky 500
  skySoft: '#F0F9FF', // Sky 50
  onPrimary: '#ffffff',
  ink: '#0F172A', // Slate 900
  body: '#475569', // Slate 600
  mute: '#64748B', // Slate 500
  hairline: '#E2E8F0', // Slate 200
  hairlineStrong: '#CBD5E1', // Slate 300
  canvas: '#ffffff',
  canvasSoft: '#F8FAFC', // Slate 50 (#app background)
  canvasSoft2: '#F1F5F9', // Slate 100
  link: '#059669',
  linkDeep: '#047857',
  success: '#059669',
  error: '#E11D48', // Rose 600
  errorSoft: '#FFF1F2', // Rose 50
  errorDeep: '#BE123C', // Rose 700
  warning: '#F59E0B',
  text: '#0F172A',
  border: '#E2E8F0',
};

export const darkColors = {
  primary: '#10B981',
  primaryDeep: '#059669',
  teal: '#0F766E',
  emeraldSoft: '#064E3B',
  emeraldLight: '#065F46',
  violet: '#8B5CF6',
  violetDeep: '#7C3AED',
  violetSoft: '#2E1065',
  amber: '#FBBF24',
  amberSoft: '#451A03',
  sky: '#38BDF8',
  skySoft: '#0C4A6E',
  onPrimary: '#ffffff',
  ink: '#F8FAFC',
  body: '#CBD5E1',
  mute: '#94A3B8',
  hairline: '#334155',
  hairlineStrong: '#475569',
  canvas: '#0F172A',
  canvasSoft: '#1E293B',
  canvasSoft2: '#334155',
  link: '#34D399',
  linkDeep: '#10B981',
  success: '#34D399',
  error: '#FB7185',
  errorSoft: '#4C0519',
  errorDeep: '#F43F5E',
  warning: '#FBBF24',
  text: '#F8FAFC',
  border: '#334155',
};

export type ThemeColors = typeof lightColors;
// Fallback for backwards compatibility while migrating
export const colors = lightColors;

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  '2xl': 40,
  '3xl': 48,
  '4xl': 64,
  '5xl': 96,
  '6xl': 128,
  section: 192,
};

export const rounded = {
  none: 0,
  xs: 4,
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  pillSm: 64,
  pill: 100,
  full: 9999,
};

// We create a function to generate typography styles dynamically based on the active color palette.
export const getTypography = (currentColors: ThemeColors) => ({
  displayLg: {
    fontSize: 32,
    fontWeight: '600' as const,
    lineHeight: 40,
    letterSpacing: -1.28,
    color: currentColors.ink,
  },
  displayMd: {
    fontSize: 24,
    fontWeight: '600' as const,
    lineHeight: 32,
    letterSpacing: -0.96,
    color: currentColors.ink,
  },
  displaySm: {
    fontSize: 20,
    fontWeight: '600' as const,
    lineHeight: 28,
    letterSpacing: -0.6,
    color: currentColors.ink,
  },
  bodyLg: {
    fontSize: 18,
    fontWeight: '400' as const,
    lineHeight: 28,
    letterSpacing: 0,
    color: currentColors.ink,
  },
  bodyMd: {
    fontSize: 16,
    fontWeight: '400' as const,
    lineHeight: 24,
    color: currentColors.ink,
  },
  bodyMdStrong: {
    fontSize: 16,
    fontWeight: '500' as const,
    lineHeight: 24,
    color: currentColors.ink,
  },
  bodySm: {
    fontSize: 14,
    fontWeight: '400' as const,
    lineHeight: 20,
    letterSpacing: -0.28,
    color: currentColors.body,
  },
  bodySmStrong: {
    fontSize: 14,
    fontWeight: '500' as const,
    lineHeight: 20,
    letterSpacing: -0.28,
    color: currentColors.ink,
  },
  caption: {
    fontSize: 12,
    fontWeight: '400' as const,
    lineHeight: 16,
    color: currentColors.body,
  },
  captionMono: {
    fontFamily: 'monospace',
    fontSize: 12,
    fontWeight: '400' as const,
    lineHeight: 16,
    color: currentColors.body,
  },
  code: {
    fontFamily: 'monospace',
    fontSize: 13,
    fontWeight: '400' as const,
    lineHeight: 20,
    color: currentColors.ink,
  },
  buttonMd: {
    fontSize: 14,
    fontWeight: '500' as const,
    lineHeight: 20,
    color: currentColors.onPrimary,
  },
  buttonLg: {
    fontSize: 16,
    fontWeight: '500' as const,
    lineHeight: 24,
    color: currentColors.onPrimary,
  },
});

export const typography = getTypography(lightColors);
