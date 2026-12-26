import { useState, type ReactNode } from 'react';
import {
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { createThemedStyles, stitchColors, stitchRadius } from '../../theme/stitch';
import { Icon } from './Icon';
import { StitchText } from './StitchText';

export interface TextFieldProps extends TextInputProps {
  label?: string;
  error?: string | null;
  hint?: string;
  leftIcon?: string;
  right?: ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: TextInputProps['style'];
  required?: boolean;
}

/** Stitch outlined text field with label, focus/error ring and accessible error text. */
export function TextField({
  label,
  error,
  hint,
  leftIcon,
  right,
  containerStyle,
  inputStyle,
  required = false,
  onFocus,
  onBlur,
  style,
  multiline,
  ...rest
}: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const hasError = Boolean(error);
  const borderColor = hasError
    ? stitchColors.danger
    : focused
      ? stitchColors.secondary
      : stitchColors.lightOutlineVariant;
  return (
    <View style={[styles.wrap, containerStyle]}>
      {label ? (
        <StitchText variant="labelMd" color={hasError ? stitchColors.dangerText : stitchColors.lightOnSurface}>
          {label}
          {required ? ' *' : ''}
        </StitchText>
      ) : null}
      <View
        style={[
          styles.inputWrap,
          multiline && styles.multilineWrap,
          { borderColor, borderWidth: focused || hasError ? 2 : 1 },
        ]}
      >
        {leftIcon ? (
          <Icon
            name={leftIcon}
            size={20}
            color={hasError ? stitchColors.dangerText : stitchColors.lightOnSurfaceVariant}
          />
        ) : null}
        <TextInput
          {...rest}
          multiline={multiline}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          placeholderTextColor={stitchColors.secondaryText}
          style={[styles.input, multiline && styles.multilineInput, inputStyle, style]}
          accessibilityLabel={rest.accessibilityLabel ?? label}
        />
        {right}
      </View>
      {error ? (
        <StitchText variant="bodySm" color={stitchColors.dangerText} accessibilityRole="alert">
          {error}
        </StitchText>
      ) : hint ? (
        <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
          {hint}
        </StitchText>
      ) : null}
    </View>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  wrap: { gap: 4 },
  inputWrap: {
    minHeight: 46,
    borderRadius: stitchRadius.full,
    backgroundColor: colors.glassSurface,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  multilineWrap: { alignItems: 'flex-start', paddingVertical: 10 },
  input: {
    flex: 1,
    minHeight: 40,
    color: colors.lightOnSurface,
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    lineHeight: 20,
    paddingVertical: 8,
  },
  multilineInput: { minHeight: 92, textAlignVertical: 'top' },
}));
