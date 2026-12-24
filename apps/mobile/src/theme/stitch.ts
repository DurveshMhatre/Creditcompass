import type { TextStyle, ViewStyle } from 'react-native';

/** Exact CreditCompass / Stitch Android palette. */
export const stitchColors = {
  secondary: '#16A6A1',
  onSecondary: '#00201F',
  tealText: '#006A66',
  accent: '#DDF5EF',
  onAccent: '#003735',
  secondaryText: '#697789',
  border: '#E5EAF0',
  success: '#159B70',
  onSuccess: '#002115',
  successContainer: '#DDF5EF',
  onSuccessContainer: '#003826',
  warning: '#E8A23B',
  onWarning: '#2A1800',
  warningContainer: '#FFEEDD',
  onWarningContainer: '#462B00',
  danger: '#DC6262',
  onDanger: '#410006',
  dangerText: '#A5393B',
  dangerContainer: '#FFEDEB',
  onDangerContainer: '#410006',
  primary10: '#021C3A',
  primary20: '#1B3150',
  primary90: '#D5E3FF',
  primary95: '#EBF1FF',
  neutral95: '#E9F1FF',
  lightPrimary: '#142B4A',
  lightOnPrimary: '#FFFFFF',
  lightBackground: '#F7F9FA',
  lightOnBackground: '#182638',
  lightSurface: '#FFFFFF',
  lightOnSurface: '#182638',
  lightSurfaceVariant: '#F6F8FB',
  lightOnSurfaceVariant: '#526071',
  lightOutline: '#697789',
  lightOutlineVariant: '#E5EAF0',
  white: '#FFFFFF',
  transparent: 'transparent',
} as const;

export const stitchSpacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  section: 16,
  pageMargin: 16,
} as const;

export const stitchRadius = {
  sm: 8,
  md: 12,
  lg: 14,
  xl: 20,
  full: 9999,
} as const;

export const stitchLayout = {
  maxWidth: 430,
  pageMargin: 16,
  bottomTabHeight: 62,
  minTouchTarget: 44,
  minPrimaryButtonHeight: 44,
} as const;

export const fontFamilies = {
  headline: 'WixMadeforDisplay_700Bold',
  headlineSemibold: 'WixMadeforDisplay_600SemiBold',
  body: 'InstrumentSans_400Regular',
  bodySemibold: 'InstrumentSans_600SemiBold',
  mono: 'SourceCodePro_500Medium',
} as const;

export type StitchTextVariant =
  | 'displayLg'
  | 'displayLgMobile'
  | 'headlineLg'
  | 'headlineMd'
  | 'headlineSm'
  | 'titleMd'
  | 'bodyLg'
  | 'bodyMd'
  | 'bodySm'
  | 'labelLg'
  | 'labelMd'
  | 'labelSm'
  | 'monoMd';

export const stitchTextStyles: Record<StitchTextVariant, TextStyle> = {
  displayLg: {
    fontFamily: fontFamilies.headline,
    fontSize: 44,
    lineHeight: 50,
    letterSpacing: -0.5,
  },
  displayLgMobile: {
    fontFamily: fontFamilies.headline,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.5,
  },
  headlineLg: {
    fontFamily: fontFamilies.headline,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.25,
  },
  headlineMd: {
    fontFamily: fontFamilies.headlineSemibold,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.2,
  },
  headlineSm: {
    fontFamily: fontFamilies.headlineSemibold,
    fontSize: 17,
    lineHeight: 22,
  },
  titleMd: {
    fontFamily: fontFamilies.bodySemibold,
    fontSize: 15,
    lineHeight: 20,
  },
  bodyLg: {
    fontFamily: fontFamilies.body,
    fontSize: 16,
    lineHeight: 24,
  },
  bodyMd: {
    fontFamily: fontFamilies.body,
    fontSize: 14,
    lineHeight: 20,
  },
  bodySm: {
    fontFamily: fontFamilies.body,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.1,
  },
  labelLg: {
    fontFamily: fontFamilies.bodySemibold,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: 0.1,
  },
  labelMd: {
    fontFamily: fontFamilies.bodySemibold,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.1,
  },
  labelSm: {
    fontFamily: fontFamilies.bodySemibold,
    fontSize: 12,
    lineHeight: 14,
    letterSpacing: 0.3,
  },
  monoMd: {
    fontFamily: fontFamilies.mono,
    fontSize: 13,
    lineHeight: 18,
  },
};

export const stitchShadows = {
  card: {
    shadowColor: '#182638',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  floating: {
    shadowColor: '#182638',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 4,
  },
} satisfies Record<string, ViewStyle>;
