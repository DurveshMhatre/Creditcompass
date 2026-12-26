import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import { createThemedStyles, stitchRadius } from '../../theme/stitch';
import { useStitchTheme } from '../../theme/ThemeProvider';
import { StitchText } from './StitchText';

export type PillTone = 'accent' | 'success' | 'warning' | 'danger' | 'neutral' | 'primary' | 'outline';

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
  const { colors } = useStitchTheme();
  const tones: Record<PillTone, { bg: string; fg: string; border?: string }> = {
    accent: { bg: colors.accent, fg: colors.onAccent },
    success: { bg: colors.successContainer, fg: colors.onSuccessContainer },
    warning: { bg: colors.warningContainer, fg: colors.onWarningContainer },
    danger: { bg: colors.dangerContainer, fg: colors.onDangerContainer },
    neutral: { bg: colors.lightSurfaceVariant, fg: colors.lightOnSurfaceVariant },
    primary: { bg: colors.lightPrimaryContainer, fg: colors.lightOnPrimaryContainer },
    outline: {
      bg: colors.glassSurface,
      fg: colors.lightOnSurface,
      border: colors.glassBorder,
    },
  };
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

const styles = createThemedStyles((colors) => StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: stitchRadius.full,
  },
}));
