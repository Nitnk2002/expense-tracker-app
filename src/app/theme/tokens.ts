export const lightColors = {
  primary: '#059669', // Rich Emerald Green for money/fintech feel
  onPrimary: '#ffffff',
  ink: '#111827', // Crisp high-contrast ink
  body: '#4b5563',
  mute: '#6b7280',
  hairline: '#e5e7eb',
  hairlineStrong: '#d1d5db',
  canvas: '#ffffff',
  canvasSoft: '#f9fafb',
  canvasSoft2: '#f3f4f6',
  link: '#0284c7',
  linkDeep: '#0369a1',
  success: '#059669',
  error: '#dc2626',
  errorSoft: '#fee2e2',
  errorDeep: '#b91c1c',
  warning: '#d97706',
  text: '#111827',
  border: '#e5e7eb',
};

export const darkColors = {
  primary: '#10b981',
  onPrimary: '#ffffff',
  ink: '#f9fafb',
  body: '#d1d5db',
  mute: '#9ca3af',
  hairline: '#27272a',
  hairlineStrong: '#3f3f46',
  canvas: '#111315',
  canvasSoft: '#181a1f',
  canvasSoft2: '#22252b',
  link: '#38bdf8',
  linkDeep: '#7dd3fc',
  success: '#34d399',
  error: '#f87171',
  errorSoft: '#7f1d1d',
  errorDeep: '#ef4444',
  warning: '#fbbf24',
  text: '#f9fafb',
  border: '#27272a',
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
