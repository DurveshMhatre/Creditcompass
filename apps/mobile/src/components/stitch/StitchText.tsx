import type { TextStyle } from 'react-native';
import { stitchColors, stitchTextStyles, type StitchTextVariant } from '../../theme/stitch';
import { Text, type TextProps } from 'react-native';

export interface StitchTextProps extends TextProps {
  variant?: StitchTextVariant;
  color?: string;
  align?: TextStyle['textAlign'];
  tabular?: boolean;
  weight?: 'regular' | 'semibold' | 'bold';
}

/** Typography primitive enforcing Stitch type scale, family, and colour defaults. */
export function StitchText({
  variant = 'bodyMd',
  color = stitchColors.lightOnSurface,
  align,
  tabular = false,
  weight,
  style,
  ...rest
}: StitchTextProps) {
  const base = stitchTextStyles[variant];
  return (
    <Text
      {...rest}
      style={[
        base,
        weight === 'semibold' && { fontFamily: 'Inter_600SemiBold' },
        weight === 'bold' && { fontFamily: 'PlusJakartaSans_700Bold' },
        { color, textAlign: align },
        tabular && { fontVariant: ['tabular-nums'] },
        style,
      ]}
    />
  );
}
