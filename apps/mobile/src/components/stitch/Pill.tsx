import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import { stitchColors, stitchRadius } from '../../theme/stitch';
import { StitchText } from './StitchText';

export type PillTone = 'accent' | 'success' | 'warning' | 'danger' | 'neutral' | 'primary' | 'outline';

const tones: Record<PillTone, { bg: string; fg: string; border?: string }> = {
  accent: { bg: stitchColors.accent, fg: stitchColors.onAccent },
  success: { bg: stitchColors.successContainer, fg: stitchColors.onSuccessContainer },
  warning: { bg: stitchColors.warningContainer, fg: stitchColors.onWarningContainer },
  danger: { bg: stitchColors.dangerContainer, fg: stitchColors.onDanger },
  neutral: { bg: stitchColors.lightSurfaceVariant, fg: stitchColors.lightOnSurfaceVariant },
  primary: { bg: stitchColors.primary20, fg: stitchColors.primary95 },
  outline: { bg: stitchColors.lightSurface, fg: stitchColors.lightOnSurface, border: stitchColors.lightOutlineVariant },
};

export function Pill({
  label,
  tone = 'neutral',
  icon,
  style,
}: {
  label: string;
  tone?: PillTone;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const t = tones[tone];
  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: t.bg, borderColor: t.border ?? 'transparent', borderWidth: t.border ? 1 : 0 },
        style,
      ]}
    >
      {icon}
      <StitchText variant="labelSm" color={t.fg} numberOfLines={1}>
        {label}
      </StitchText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: stitchRadius.full,
  },
});
