import { View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { stitchColors } from '../../theme/stitch';

function normalize(values: number[]): number[] {
  if (values.length === 0) return [0, 0];
  if (values.length === 1) return [values[0], values[0]];
  return values;
}

function toPath(values: number[], width: number, height: number, pad = 4): string {
  const points = normalize(values);
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const step = (width - pad * 2) / Math.max(1, points.length - 1);
  return points
    .map((v, i) => {
      const x = pad + i * step;
      const y = pad + (1 - (v - min) / span) * (height - pad * 2);
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
}

export function Sparkline({
  values,
  color = stitchColors.secondary,
  width = 112,
  height = 56,
}: {
  values: number[];
  color?: string;
  width?: number;
  height?: number;
}) {
  const points = normalize(values);
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const step = (width - 8) / Math.max(1, points.length - 1);
  const last = points[points.length - 1] ?? 0;
  const lastX = 4 + (points.length - 1) * step;
  const lastY = 4 + (1 - (last - min) / span) * (height - 8);
  return (
    <Svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} accessible={false}>
      <Path d={toPath(values, width, height, 4)} fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={lastX} cy={lastY} r={4} fill={stitchColors.accent} />
    </Svg>
  );
}

export function TrendLineChart({
  values,
  height = 140,
  color = stitchColors.secondary,
  accessibilityLabel = 'Score trend chart',
}: {
  values: number[];
  height?: number;
  color?: string;
  accessibilityLabel?: string;
}) {
  const points = normalize(values);
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const path = points
    .map((v, i) => {
      const x = 10 + (i * 300) / Math.max(1, points.length - 1);
      const y = 122 - ((v - min) / span) * 94;
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
  const last = points[points.length - 1] ?? 0;
  const lastX = 310;
  const lastY = 122 - ((last - min) / span) * 94;
  return (
    <View style={{ height }} accessible accessibilityLabel={accessibilityLabel}>
      <Svg viewBox="0 0 320 140" width="100%" height="100%">
        {[20, 65, 110].map((y) => (
          <Line key={y} x1={0} y1={y} x2={320} y2={y} stroke={stitchColors.border} strokeWidth={1} strokeDasharray="4 4" />
        ))}
        <Path d={path} fill="none" stroke={color} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx={lastX} cy={lastY} r={5} fill={color} stroke={stitchColors.lightSurface} strokeWidth={2} />
      </Svg>
    </View>
  );
}
