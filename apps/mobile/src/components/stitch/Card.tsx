import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { stitchColors, stitchRadius, stitchShadows } from '../../theme/stitch';

export interface CardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
  padded?: boolean;
  variant?: 'default' | 'elevated' | 'primary' | 'muted' | 'accent';
}

/** Stitch bordered surface card with optional press behavior. */
export function Card({
  children,
  style,
  onPress,
  accessibilityLabel,
  padded = true,
  variant = 'default',
}: CardProps) {
  const bg =
    variant === 'primary'
      ? stitchColors.lightPrimary
      : variant === 'muted'
        ? stitchColors.lightSurfaceVariant
        : variant === 'accent'
          ? stitchColors.accent
          : stitchColors.lightSurface;
  const content = <>{children}</>;
  const cardStyle = [
    styles.card,
    padded && styles.padded,
    {
      backgroundColor: bg,
      borderColor: variant === 'primary' ? stitchColors.lightPrimary : stitchColors.lightOutlineVariant,
    },
    variant === 'elevated' && stitchShadows.card,
    style,
  ];
  if (!onPress) return <View style={cardStyle}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [cardStyle, pressed && { opacity: 0.82 }]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: stitchRadius.md,
    borderWidth: 1,
    borderColor: stitchColors.lightOutlineVariant,
    overflow: 'hidden',
  },
  padded: { padding: 16 },
});
