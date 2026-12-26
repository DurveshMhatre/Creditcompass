import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { createThemedStyles, stitchLayout, stitchRadius, stitchShadows } from '../../theme/stitch';
import { useStitchTheme } from '../../theme/ThemeProvider';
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
  const { colors } = useStitchTheme();
  const palette: Record<ButtonVariant, { bg: string; fg: string; border: string }> = {
    primary: {
      bg: colors.lightPrimaryDeep,
      fg: colors.lightOnPrimaryDeep,
      border: colors.lightPrimaryMidnight,
    },
    secondary: {
      bg: colors.glassSurfaceStrong,
      fg: colors.lightPrimaryDeep,
      border: colors.glassBorder,
    },
    accent: { bg: colors.accent, fg: colors.onAccent, border: colors.accent },
    outline: { bg: 'transparent', fg: colors.lightPrimaryDeep, border: colors.glassBorder },
    ghost: { bg: 'transparent', fg: colors.lightPrimaryDeep, border: 'transparent' },
    danger: { bg: colors.dangerContainer, fg: colors.dangerText, border: colors.danger },
  };
  const c = palette[variant];
  const height = size === 'lg' ? 48 : size === 'sm' ? 44 : stitchLayout.minPrimaryButtonHeight;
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
        variant === 'primary' && stitchShadows.card,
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
            style={{ fontSize, fontFamily: 'Inter_600SemiBold' }}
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
  const { colors } = useStitchTheme();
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
            filled ? colors.lightPrimary : variant === 'outline' ? colors.glassSurface : 'transparent',
          borderColor: variant === 'outline' ? colors.glassBorder : 'transparent',
        },
        pressed && styles.pressed,
        disabled && { opacity: 0.55 },
        style,
      ]}
    >
      <Icon
        name={icon}
        size={21}
        color={filled ? colors.lightOnPrimary : colors.lightOnSurface}
      />
      {badge ? <View style={styles.badgeDot} /> : null}
    </Pressable>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  base: {
    borderRadius: stitchRadius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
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
    overflow: 'hidden',
  },
  badgeDot: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.secondary,
  },
}));
