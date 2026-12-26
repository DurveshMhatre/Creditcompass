import type { TextStyle, ViewStyle } from 'react-native';

/**
 * CreditCompass Ocean Glass palette.
 *
 * The exported `stitchColors` object is backed by live getters so existing
 * components read the active light/dark palette during render. Module-level
 * styles that depend on colours must use `createThemedStyles` so they are
 * rebuilt when the theme changes instead of being frozen at import time.
 */
const lightColors = {
  secondary: '#2673A6',
  onSecondary: '#FFFFFF',
  tealText: '#164E72',
  accent: '#E7F1F8',
  onAccent: '#102A43',
  secondaryText: '#4E6074',
  border: '#DCE6EF',
  success: '#164E72',
  onSuccess: '#FFFFFF',
  successContainer: '#E7F1F8',
  onSuccessContainer: '#102A43',
  warning: '#904D00',
  onWarning: '#FFFFFF',
  warningContainer: '#FFEDE3',
  onWarningContainer: '#4D2600',
  danger: '#B52426',
  onDanger: '#FFFFFF',
  dangerText: '#B52426',
  dangerContainer: '#FFEDEB',
  onDangerContainer: '#680009',
  primary10: '#102A43',
  primary20: '#164E72',
  primary90: '#D7E7F7',
  primary95: '#E7F1F8',
  neutral95: '#F2F7FB',
  white: '#FFFFFF',
  transparent: 'transparent',
  lightPrimary: '#2673A6',
  lightOnPrimary: '#FFFFFF',
  lightPrimaryDeep: '#164E72',
  lightOnPrimaryDeep: '#FFFFFF',
  lightPrimaryMidnight: '#102A43',
  lightOnPrimaryMidnight: '#FFFFFF',
  lightPrimaryContainer: '#E7F1F8',
  lightOnPrimaryContainer: '#102A43',
  lightBackground: '#F2F7FB',
  lightOnBackground: '#26384A',
  lightSurface: '#FFFFFF',
  lightOnSurface: '#26384A',
  lightSurfaceVariant: '#E7F1F8',
  lightOnSurfaceVariant: '#4E6074',
  lightSurfaceIce: '#E7F1F8',
  lightOnSurfaceIce: '#102A43',
  lightOutline: '#B6C8DF',
  lightOutlineVariant: '#DCE6EF',
  glassSurface: 'rgba(255, 255, 255, 0.56)',
  glassSurfaceStrong: 'rgba(255, 255, 255, 0.68)',
  glassSurfaceSoft: 'rgba(255, 255, 255, 0.45)',
  glassBorder: 'rgba(220, 230, 239, 0.92)',
  glassHighlight: 'rgba(255, 255, 255, 0.92)',
  glassEdge: 'rgba(220, 230, 239, 0.88)',
  heroStart: '#164E72',
  heroMid: '#102A43',
  heroEnd: '#2673A6',
  heroGlow: 'rgba(76, 145, 200, 0.55)',
  ambientOne: 'rgba(76, 145, 200, 0.28)',
  ambientTwo: 'rgba(38, 115, 166, 0.24)',
  ambientThree: 'rgba(22, 78, 114, 0.20)',
  infoContainer: '#E7F1F8',
  onInfoContainer: '#102A43',
} as const;

export type StitchPalette = { [K in keyof typeof lightColors]: string };

const darkColors: StitchPalette = {
  secondary: '#4C91C8',
  onSecondary: '#061826',
  tealText: '#7FC4F2',
  accent: '#16314D',
  onAccent: '#E7F1F8',
  secondaryText: '#A8BDD1',
  border: 'rgba(76, 145, 200, 0.25)',
  success: '#7FC4F2',
  onSuccess: '#061826',
  successContainer: '#16314D',
  onSuccessContainer: '#E7F1F8',
  warning: '#F2BB6A',
  onWarning: '#2A1800',
  warningContainer: '#3B2A12',
  onWarningContainer: '#FFE2B8',
  danger: '#F08A8D',
  onDanger: '#3A0A0D',
  dangerText: '#F4A0A2',
  dangerContainer: '#3D181B',
  onDangerContainer: '#FFDADB',
  primary10: '#071524',
  primary20: '#0B1E33',
  primary90: '#D6E6F5',
  primary95: '#E7F1F8',
  neutral95: '#0B1E33',
  white: '#FFFFFF',
  transparent: 'transparent',
  lightPrimary: '#7FC4F2',
  lightOnPrimary: '#061826',
  lightPrimaryDeep: '#8CCBF7',
  lightOnPrimaryDeep: '#061826',
  lightPrimaryMidnight: '#071524',
  lightOnPrimaryMidnight: '#E7F1F8',
  lightPrimaryContainer: '#16314D',
  lightOnPrimaryContainer: '#E7F1F8',
  lightBackground: '#071524',
  lightOnBackground: '#E7F1F8',
  lightSurface: '#0B1E33',
  lightOnSurface: '#FFFFFF',
  lightSurfaceVariant: '#102A43',
  lightOnSurfaceVariant: '#B6C8DF',
  lightSurfaceIce: '#102A43',
  lightOnSurfaceIce: '#E7F1F8',
  lightOutline: '#4C91C8',
  lightOutlineVariant: 'rgba(76, 145, 200, 0.25)',
  glassSurface: 'rgba(16, 42, 67, 0.55)',
  glassSurfaceStrong: 'rgba(16, 42, 67, 0.62)',
  glassSurfaceSoft: 'rgba(16, 42, 67, 0.45)',
  glassBorder: 'rgba(76, 145, 200, 0.25)',
  glassHighlight: 'rgba(76, 145, 200, 0.25)',
  glassEdge: 'rgba(76, 145, 200, 0.25)',
  heroStart: '#164E72',
  heroMid: '#071524',
  heroEnd: '#2673A6',
  heroGlow: 'rgba(76, 145, 200, 0.5)',
  ambientOne: 'rgba(76, 145, 200, 0.22)',
  ambientTwo: 'rgba(38, 115, 166, 0.20)',
  ambientThree: 'rgba(22, 78, 114, 0.24)',
  infoContainer: '#16314D',
  onInfoContainer: '#E7F1F8',
};

let activePalette: StitchPalette = lightColors;
let activeMode: 'light' | 'dark' = 'light';
let themeVersion = 0;

export function setStitchThemeMode(mode: 'light' | 'dark'): void {
  if (mode === activeMode) return;
  activeMode = mode;
  activePalette = mode === 'dark' ? darkColors : lightColors;
  themeVersion += 1;
}

export function getStitchThemeMode(): 'light' | 'dark' {
  return activeMode;
}

export function getStitchPalette(mode: 'light' | 'dark' = activeMode): StitchPalette {
  return mode === 'dark' ? darkColors : lightColors;
}

/** Live colour tokens. Always read these during render or inside a themed style factory. */
export const stitchColors = {} as StitchPalette;
for (const key of Object.keys(lightColors) as Array<keyof StitchPalette>) {
  Object.defineProperty(stitchColors, key, {
    enumerable: true,
    get: () => activePalette[key],
  });
}

/**
 * Defers a stylesheet's evaluation until a style key is accessed and rebuilds
 * it whenever the active theme changes.
 */
export function createThemedStyles<T extends Record<string, unknown>>(
  factory: (colors: StitchPalette) => T,
): T {
  const keys = Object.keys(factory(lightColors));
  let cached: T | null = null;
  let cachedVersion = -1;
  const styles = {} as T;
  for (const key of keys) {
    Object.defineProperty(styles, key, {
      enumerable: true,
      get: () => {
        if (!cached || cachedVersion !== themeVersion) {
          cached = factory(activePalette);
          cachedVersion = themeVersion;
        }
        return cached[key];
      },
    });
  }
  return styles;
}

export const stitchSpacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  section: 24,
  pageMargin: 18,
} as const;

export const stitchRadius = {
  sm: 8,
  md: 18,
  lg: 22,
  xl: 24,
  full: 9999,
} as const;

export const stitchLayout = {
  maxWidth: 430,
  pageMargin: 18,
  bottomTabHeight: 62,
  minTouchTarget: 44,
  minPrimaryButtonHeight: 44,
} as const;

export const fontFamilies = {
  headline: 'PlusJakartaSans_700Bold',
  headlineSemibold: 'PlusJakartaSans_600SemiBold',
  body: 'Inter_400Regular',
  bodySemibold: 'Inter_600SemiBold',
  label: 'Inter_500Medium',
  mono: 'Inter_600SemiBold',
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
    letterSpacing: -0.3,
  },
  headlineMd: {
    fontFamily: fontFamilies.headlineSemibold,
    fontSize: 19,
    lineHeight: 26,
    letterSpacing: -0.2,
  },
  headlineSm: {
    fontFamily: fontFamilies.headlineSemibold,
    fontSize: 17,
    lineHeight: 22,
  },
  titleMd: {
    fontFamily: fontFamilies.headlineSemibold,
    fontSize: 15,
    lineHeight: 20,
  },
  bodyLg: {
    fontFamily: fontFamilies.body,
    fontSize: 15,
    lineHeight: 22,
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
    fontFamily: fontFamilies.label,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.1,
  },
  labelMd: {
    fontFamily: fontFamilies.label,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.1,
  },
  labelSm: {
    fontFamily: fontFamilies.label,
    fontSize: 12,
    lineHeight: 14,
    letterSpacing: 0.2,
  },
  monoMd: {
    fontFamily: fontFamilies.mono,
    fontSize: 13,
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
  },
};

export const stitchShadows = {
  // Keep elevation 0 on Android so translucent frosted glass cards never render an opaque Material shadow box.
  card: {
    shadowColor: '#102A43',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 0,
  },
  floating: {
    shadowColor: '#102A43',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 4,
  },
} satisfies Record<string, ViewStyle>;
