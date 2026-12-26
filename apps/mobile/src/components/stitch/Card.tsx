import type { ReactNode } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { stitchShadows } from '../../theme/stitch';
import { useStitchTheme } from '../../theme/ThemeProvider';
import { GlassSurface, splitGlassStyle } from './GlassSurface';

export interface CardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
  padded?: boolean;
  variant?: 'default' | 'elevated' | 'primary' | 'muted' | 'accent';
}

/** Ocean Glass card: blurred frosted surface, #DCE6EF specular border and soft top highlight. */
export function Card({
  children,
  style,
  onPress,
  accessibilityLabel,
  padded = true,
  variant = 'default',
}: CardProps) {
  const { colors } = useStitchTheme();
  const paddingStyle = padded ? styles.padded : undefined;
  const surfaceProps = {
    strong: variant === 'elevated' || variant === 'primary',
    soft: variant === 'muted',
    backgroundColor:
      variant === 'primary'
        ? colors.heroStart
        : variant === 'accent'
          ? colors.accent
          : variant === 'muted'
            ? colors.lightSurfaceVariant
            : undefined,
    borderColor: variant === 'primary' || variant === 'accent' ? colors.glassBorder : undefined,
  };

  if (!onPress) {
    return (
      <GlassSurface style={style} contentStyle={paddingStyle} {...surfaceProps}>
        {children}
      </GlassSurface>
    );
  }

  const split = splitGlassStyle(style);
  const fillParent = split.item.flex !== undefined || split.item.height !== undefined;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [split.item, pressed && styles.pressed, stitchShadows.card]}
    >
      <GlassSurface
        style={[split.shell, fillParent && styles.fillParent]}
        contentStyle={[paddingStyle, split.content]}
        {...surfaceProps}
      >
        {children}
      </GlassSurface>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  padded: { padding: 16 },
  // flexGrow (not flex: 1) preserves auto flexBasis inside ScrollView rows while equalising heights.
  fillParent: { flexGrow: 1 },
  pressed: { opacity: 0.82 },
});
