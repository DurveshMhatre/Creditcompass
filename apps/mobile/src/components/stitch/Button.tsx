import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { stitchColors, stitchLayout, stitchRadius } from '../../theme/stitch';
import { Icon } from './Icon';
import { StitchText } from './StitchText';

export type ButtonVariant = 'primary' | 'secondary' | 'accent' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: string;
  iconRight?: string;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
}

const palette: Record<ButtonVariant, { bg: string; fg: string; border: string }> = {
  primary: { bg: stitchColors.lightPrimary, fg: stitchColors.lightOnPrimary, border: stitchColors.lightPrimary },
  secondary: { bg: stitchColors.lightSurface, fg: stitchColors.lightPrimary, border: stitchColors.lightOutlineVariant },
  accent: { bg: stitchColors.accent, fg: stitchColors.onAccent, border: stitchColors.accent },
  outline: { bg: 'transparent', fg: stitchColors.tealText, border: stitchColors.lightOutlineVariant },
  ghost: { bg: 'transparent', fg: stitchColors.lightPrimary, border: 'transparent' },
  danger: { bg: stitchColors.dangerContainer, fg: stitchColors.dangerText, border: stitchColors.danger },
};

/** Stitch button with min touch targets, loading and disabled states. */
export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  loading = false,
  disabled = false,
  fullWidth = true,
  style,
  accessibilityLabel,
  testID,
}: ButtonProps) {
  const c = palette[variant];
  const height = size === 'lg' ? 46 : size === 'sm' ? 44 : stitchLayout.minPrimaryButtonHeight;
  const fontSize = size === 'sm' ? 13 : size === 'lg' ? 15 : 14;
  const isDisabled = disabled || loading;
  return (
    <Pressable
      onPress={isDisabled ? undefined : onPress}
      disabled={isDisabled}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: height,
          backgroundColor: c.bg,
          borderColor: c.border,
          opacity: isDisabled ? 0.55 : 1,
        },
        fullWidth && styles.fullWidth,
        pressed && !isDisabled && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={c.fg} size="small" accessibilityLabel="Loading" />
      ) : (
        <View style={styles.content}>
          {icon ? <Icon name={icon} size={18} color={c.fg} /> : null}
          <StitchText
            variant="labelMd"
            color={c.fg}
            style={{ fontSize, fontFamily: 'InstrumentSans_600SemiBold' }}
            numberOfLines={1}
          >
            {label}
          </StitchText>
          {iconRight ? <Icon name={iconRight} size={18} color={c.fg} /> : null}
        </View>
      )}
    </Pressable>
  );
}

export interface IconButtonProps {
  icon: string;
  onPress?: () => void;
  accessibilityLabel: string;
  variant?: 'outline' | 'ghost' | 'filled';
  size?: number;
  disabled?: boolean;
  badge?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  variant = 'outline',
  size = 44,
  disabled = false,
  badge = false,
  style,
}: IconButtonProps) {
  const filled = variant === 'filled';
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={6}
      style={({ pressed }) => [
        styles.iconBtn,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor:
            filled ? stitchColors.lightPrimary : variant === 'outline' ? stitchColors.lightSurface : 'transparent',
          borderColor: variant === 'outline' ? stitchColors.lightOutlineVariant : 'transparent',
        },
        pressed && styles.pressed,
        disabled && { opacity: 0.55 },
        style,
      ]}
    >
      <Icon
        name={icon}
        size={21}
        color={filled ? stitchColors.lightOnPrimary : stitchColors.lightOnSurface}
      />
      {badge ? <View style={styles.badgeDot} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: stitchRadius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  fullWidth: { width: '100%' },
  content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  pressed: { opacity: 0.78 },
  iconBtn: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  badgeDot: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: stitchColors.secondary,
  },
});
