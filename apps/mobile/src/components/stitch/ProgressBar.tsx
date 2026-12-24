import { StyleSheet, View } from 'react-native';
import { stitchColors, stitchRadius } from '../../theme/stitch';

export function ProgressBar({
  progress,
  color = stitchColors.secondary,
  height = 8,
  accessibilityLabel,
}: {
  progress: number;
  color?: string;
  height?: number;
  accessibilityLabel?: string;
}) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  return (
    <View
      style={[styles.track, { height, borderRadius: height / 2 }]}
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
    >
      <View
        style={[
          styles.fill,
          { width: `${clamped * 100}%`, backgroundColor: color, borderRadius: height / 2 },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    backgroundColor: stitchColors.lightSurfaceVariant,
    overflow: 'hidden',
    borderRadius: stitchRadius.full,
  },
  fill: { height: '100%' },
});
