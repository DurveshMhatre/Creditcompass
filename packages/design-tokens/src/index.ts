export const colors = {
  navy: {
    950: '#07111F',
    900: '#0B192C',
    800: '#10243E',
    700: '#1A3556',
  },
  teal: {
    600: '#0D9488',
    500: '#14B8A6',
    400: '#2DD4BF',
    100: '#CCFBF1',
  },
  surface: {
    light: '#F8FAFC',
    card: '#FFFFFF',
    border: '#E2E8F0',
  },
  text: {
    primary: '#0F172A',
    secondary: '#475569',
    muted: '#64748B',
    inverse: '#F8FAFC',
  },
  status: {
    positive: '#059669',
    warning: '#D97706',
    danger: '#DC2626',
    info: '#0284C7',
  },
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  '2xl': 48,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 14,
  xl: 20,
  full: 9999,
} as const;

export const typography = {
  fontFamily: {
    sans: 'Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  },
  scale: {
    xs: 12,
    sm: 14,
    base: 16,
    lg: 18,
    xl: 22,
    '2xl': 28,
    '3xl': 36,
  },
} as const;
