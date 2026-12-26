import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { createThemedStyles, stitchColors } from '../../theme/stitch';

/** Semi-circular Stitch score gauge. Score range is clamped to the product 300-900 scale. */
export function ScoreGauge({
  score,
  min = 300,
  max = 900,
  color = stitchColors.secondary,
  height = 100,
}: {
  score?: number | null;
  min?: number;
  max?: number;
  color?: string;
  height?: number;
}) {
  const range = Math.max(1, max - min);
  const fraction =
    typeof score === 'number' && Number.isFinite(score) ? Math.max(0, Math.min(1, (score - min) / range)) : 0;
  const theta = Math.PI - fraction * Math.PI;
  const x = 90 + 72 * Math.cos(theta);
  const y = 90 - 72 * Math.sin(theta);
  return (
    <View style={[styles.wrap, { height }]} accessible accessibilityLabel={typeof score === 'number' ? `Credit score ${score} out of ${max}` : 'No score recorded'}>
      <Svg viewBox="0 0 180 100" width="100%" height="100%">
        <Path
          d="M 18 90 A 72 72 0 0 1 162 90"
          fill="none"
          stroke={stitchColors.border}
          strokeWidth={14}
          strokeLinecap="round"
        />
        {fraction > 0.005 ? (
          <Path
            d={`M 18 90 A 72 72 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)}`}
            fill="none"
            stroke={color}
            strokeWidth={14}
            strokeLinecap="round"
          />
        ) : null}
      </Svg>
    </View>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  wrap: { width: '100%' },
}));
