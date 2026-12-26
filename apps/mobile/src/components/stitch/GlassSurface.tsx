import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import {
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { stitchRadius } from '../../theme/stitch';
import { useStitchTheme } from '../../theme/ThemeProvider';

export interface GlassSurfaceProps {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Styles for the inner content container (row layout, padding, gaps). */
  contentStyle?: StyleProp<ViewStyle>;
  /** Blur strength; defaults follow the Ocean Glass frosted card scale. */
  intensity?: number;
  /** `strong` uses the higher-opacity frosted surface (hero cards, chrome, dialogs). */
  strong?: boolean;
  /** Softer translucent fill used for chips and secondary surfaces. */
  soft?: boolean;
  borderRadius?: number;
  /** Override the tinted glass fill (e.g. ocean hero gradient). */
  backgroundColor?: string;
  /** Override the specular border color. */
  borderColor?: string;
  bordered?: boolean;
}

const ITEM_STYLE_KEYS = new Set<string>([
  'alignSelf',
  'flex',
  'flexBasis',
  'flexGrow',
  'flexShrink',
  'width',
  'minWidth',
  'maxWidth',
  'height',
  'minHeight',
  'maxHeight',
  'aspectRatio',
  'margin',
  'marginTop',
  'marginBottom',
  'marginStart',
  'marginEnd',
  'marginLeft',
  'marginRight',
  'marginHorizontal',
  'marginVertical',
  'position',
  'top',
  'bottom',
  'left',
  'right',
  'start',
  'end',
  'zIndex',
]);

const SHELL_STYLE_KEYS = new Set<string>([
  'backgroundColor',
  'borderRadius',
  'borderTopLeftRadius',
  'borderTopRightRadius',
  'borderBottomLeftRadius',
  'borderBottomRightRadius',
  'borderTopStartRadius',
  'borderTopEndRadius',
  'borderBottomStartRadius',
  'borderBottomEndRadius',
  'borderWidth',
  'borderTopWidth',
  'borderRightWidth',
  'borderBottomWidth',
  'borderLeftWidth',
  'borderStartWidth',
  'borderEndWidth',
  'borderColor',
  'borderTopColor',
  'borderRightColor',
  'borderBottomColor',
  'borderLeftColor',
  'borderStartColor',
  'borderEndColor',
  'borderStyle',
  'overflow',
  'opacity',
  'transform',
  'elevation',
  'shadowColor',
  'shadowOffset',
  'shadowOpacity',
  'shadowRadius',
  'shadowElevation',
]);

/**
 * Splits a glass style into:
 * - `item`: sizing/positioning/margin for the outer-most element (Pressable or shell);
 * - `shell`: border/radius/background/overflow/shadow for the frosted shell;
 * - `content`: row/column layout, alignment, gaps and padding for the inner content.
 */
export function splitGlassStyle(style: StyleProp<ViewStyle>): {
  item: ViewStyle;
  shell: ViewStyle;
  content: ViewStyle;
} {
  const flat = StyleSheet.flatten(style) ?? {};
  const item: Record<string, unknown> = {};
  const shell: Record<string, unknown> = {};
  const content: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(flat)) {
    if (value === undefined) continue;
    if (ITEM_STYLE_KEYS.has(key)) item[key] = value;
    else if (SHELL_STYLE_KEYS.has(key)) shell[key] = value;
    else content[key] = value;
  }
  return {
    item: item as ViewStyle,
    shell: shell as ViewStyle,
    content: content as ViewStyle,
  };
}

/**
 * Real frosted-glass container backed by expo-blur.
 * Light: translucent white with #DCE6EF border and white/90 specular highlight.
 * Dark: rgba(16,42,67,0.55) over blurred ocean orbs with #4C91C8/25 specular border.
 */
export function GlassSurface({
  children,
  style,
  contentStyle,
  intensity,
  strong = false,
  soft = false,
  borderRadius = stitchRadius.lg,
  backgroundColor,
  borderColor,
  bordered = true,
}: GlassSurfaceProps) {
  const { resolved, colors } = useStitchTheme();
  const fill =
    backgroundColor ??
    (soft ? colors.glassSurfaceSoft : strong ? colors.glassSurfaceStrong : colors.glassSurface);
  const blurIntensity = intensity ?? (strong ? 44 : 28);
  const split = splitGlassStyle(style);

  return (
    <View
      style={[
        styles.shell,
        { borderRadius },
        bordered && { borderWidth: 1, borderColor: borderColor ?? colors.glassBorder },
        split.shell,
        split.item,
      ]}
    >
      {/* expo-blur's dimezisBlurView on Android Fabric stalls scrolling and bleeds a white veil over siblings. */}
      {Platform.OS === 'ios' ? (
        <BlurView
          pointerEvents="none"
          intensity={blurIntensity}
          tint={resolved === 'dark' ? 'dark' : 'light'}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <View
        pointerEvents="none"
        style={[
          styles.fill,
          {
            backgroundColor: fill,
            borderRadius: Math.max(0, borderRadius - 1),
          },
        ]}
      />
      {bordered ? (
        <View
          pointerEvents="none"
          style={[
            styles.highlight,
            {
              backgroundColor: colors.glassHighlight,
              borderTopLeftRadius: borderRadius,
              borderTopRightRadius: borderRadius,
            },
          ]}
        />
      ) : null}
      <View style={[styles.content, contentStyle, split.content]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    overflow: 'hidden',
    position: 'relative',
  },
  fill: {
    ...StyleSheet.absoluteFillObject,
  },
  highlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1,
    opacity: 0.85,
  },
  content: {
    position: 'relative',
    zIndex: 1,
  },
});
