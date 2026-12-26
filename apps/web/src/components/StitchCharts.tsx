'use client';

import { useId } from 'react';
import { formatIndianDate } from '@creditcompass/domain';
import { useTheme } from '@/components/ThemeProvider';

export type ScoreRange = '1M' | '3M' | '6M' | '1Y' | 'ALL';

export const SCORE_RANGES: ScoreRange[] = ['1M', '3M', '6M', '1Y', 'ALL'];

const RANGE_DAYS: Record<Exclude<ScoreRange, 'ALL'>, number> = {
  '1M': 30,
  '3M': 90,
  '6M': 180,
  '1Y': 365,
};

export interface ScoreChartEntry {
  score: number;
  recordedAt: string;
}

/** Returns score entries ordered oldest to newest, filtered to the selected trailing window. */
export function filterScoresByRange<T extends { recordedAt: string }>(
  entries: T[],
  range: ScoreRange,
): T[] {
  const sorted = [...entries].sort(
    (a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime(),
  );
  if (range === 'ALL' || sorted.length <= 1) return sorted;
  const latest = new Date(sorted[sorted.length - 1].recordedAt).getTime();
  if (Number.isNaN(latest)) return sorted;
  const cutoff = latest - RANGE_DAYS[range] * 24 * 60 * 60 * 1000;
  const filtered = sorted.filter((entry) => {
    const time = new Date(entry.recordedAt).getTime();
    return !Number.isNaN(time) && time >= cutoff;
  });
  return filtered.length > 0 ? filtered : sorted.slice(-1);
}

interface ChartPoint {
  x: number;
  y: number;
  score: number;
  label: string;
}

export function ScoreHistoryChart({
  entries,
  range = '6M',
  ariaLabel = 'Credit score history chart',
  variant = 'default',
  className = 'w-full h-auto',
}: {
  entries: ReadonlyArray<ScoreChartEntry>;
  range?: ScoreRange;
  ariaLabel?: string;
  variant?: 'default' | 'onDark';
  className?: string;
}) {
  const rawId = useId();
  const { resolved: theme } = useTheme();
  const gradientId = `score-area-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const pointsAsc = filterScoresByRange([...entries], range);

  if (pointsAsc.length === 0) {
    return (
      <p
        className={`font-body text-body-sm ${
          variant === 'onDark' ? 'text-primary-container' : 'text-on-surface-variant'
        }`}
      >
        No score history recorded for this range yet.
      </p>
    );
  }

  const width = 800;
  const height = 220;
  const padLeft = 52;
  const padRight = 24;
  const padTop = 22;
  const padBottom = 42;
  const plotBottom = height - padBottom;
  const plotWidth = width - padLeft - padRight;
  const plotHeight = plotBottom - padTop;

  const scores = pointsAsc.map((entry) => entry.score);
  const minScore = Math.min(...scores);
  const maxScore = Math.max(...scores);
  const pad = Math.max(8, Math.round((maxScore - minScore) * 0.12));
  const yMin = Math.max(300, Math.floor((minScore - pad) / 10) * 10);
  const yMax = Math.min(1000, Math.ceil((maxScore + pad) / 10) * 10);
  const ySpan = Math.max(1, yMax - yMin);

  const stepX = pointsAsc.length > 1 ? plotWidth / (pointsAsc.length - 1) : 0;
  const chartPoints: ChartPoint[] = pointsAsc.map((entry, index) => {
    const x = pointsAsc.length > 1 ? padLeft + index * stepX : padLeft + plotWidth / 2;
    const y = plotBottom - ((entry.score - yMin) / ySpan) * plotHeight;
    return {
      x,
      y,
      score: entry.score,
      label: formatIndianDate(entry.recordedAt),
    };
  });

  const linePath = chartPoints
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(' ');
  const first = chartPoints[0];
  const last = chartPoints[chartPoints.length - 1];
  const areaPath =
    chartPoints.length > 1
      ? `${linePath} L ${last.x.toFixed(1)} ${plotBottom} L ${first.x.toFixed(1)} ${plotBottom} Z`
      : '';

  const yTicks = [0, 1, 2, 3].map((index) => {
    const ratio = index / 3;
    return {
      y: padTop + ratio * plotHeight,
      value: Math.round(yMax - ratio * ySpan),
    };
  });

  const maxXLabels = 6;
  const labelStride = Math.max(1, Math.ceil(chartPoints.length / maxXLabels));
  const xLabels = chartPoints.filter(
    (_, index) =>
      index % labelStride === 0 || index === chartPoints.length - 1,
  );

  const colors =
    variant === 'onDark'
      ? {
          grid: 'rgba(255, 255, 255, 0.16)',
          line: '#9AD4F7',
          area: 'rgba(154, 212, 247, 0.22)',
          text: '#DCEBFA',
          point: '#FFFFFF',
          lastPoint: '#102A43',
        }
      : theme === 'dark'
        ? {
            grid: '#243D58',
            line: '#7FC4F2',
            area: 'rgba(127, 196, 242, 0.24)',
            text: '#A8BDD1',
            point: '#7FC4F2',
            lastPoint: '#07131F',
          }
        : {
            grid: '#DCE6EF',
            line: '#2673A6',
            area: 'rgba(38, 115, 166, 0.2)',
            text: '#4E6074',
            point: '#2673A6',
            lastPoint: '#102A43',
          };

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={className}
      role="img"
      aria-label={`${ariaLabel}: ${pointsAsc.length} recorded ${
        pointsAsc.length === 1 ? 'entry' : 'entries'
      }, from ${first.score} to ${last.score}`}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={colors.line} stopOpacity={variant === 'onDark' ? 0.28 : 0.24} />
          <stop offset="100%" stopColor={colors.line} stopOpacity="0" />
        </linearGradient>
      </defs>

      {yTicks.map((tick) => (
        <g key={`y-${tick.value}`}>
          <line
            x1={padLeft}
            y1={tick.y}
            x2={width - padRight}
            y2={tick.y}
            stroke={colors.grid}
            strokeWidth={1}
            strokeDasharray="4 4"
          />
          <text
            x={padLeft - 10}
            y={tick.y + 4}
            textAnchor="end"
            fontSize={11}
            fill={colors.text}
          >
            {tick.value}
          </text>
        </g>
      ))}

      {xLabels.map((point) => (
        <text
          key={`x-${point.x}`}
          x={point.x}
          y={height - 14}
          textAnchor="middle"
          fontSize={11}
          fill={colors.text}
        >
          {point.label}
        </text>
      ))}

      {areaPath ? <path d={areaPath} fill={`url(#${gradientId})`} /> : null}

      {chartPoints.length > 1 ? (
        <path
          d={linePath}
          fill="none"
          stroke={colors.line}
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}

      {chartPoints.map((point, index) => {
        const isLast = index === chartPoints.length - 1;
        return (
          <g key={`p-${point.x}-${point.score}`}>
            <circle
              cx={point.x}
              cy={point.y}
              r={isLast ? 6 : 3.5}
              fill={isLast ? colors.point : colors.line}
              stroke={isLast ? colors.lastPoint : variant === 'onDark' ? '#142B4A' : '#FFFFFF'}
              strokeWidth={isLast ? 3 : 1.5}
            />
            {isLast || chartPoints.length <= 6 ? (
              <text
                x={point.x}
                y={Math.max(12, point.y - 12)}
                textAnchor="middle"
                fontSize={11}
                fontWeight={600}
                fill={colors.text}
              >
                {point.score}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

export function RangeSelector({
  value,
  onChange,
  label = 'Time range',
}: {
  value: ScoreRange;
  onChange: (next: ScoreRange) => void;
  label?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex items-center gap-xs p-xs rounded-full bg-surface-container-low border border-border"
    >
      {SCORE_RANGES.map((range) => {
        const active = range === value;
        return (
          <button
            key={range}
            type="button"
            onClick={() => onChange(range)}
            aria-pressed={active}
            className={`min-h-[32px] px-sm py-xs rounded-full font-label text-label-md transition-colors duration-state-change ${
              active
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-surface'
            }`}
          >
            {range}
          </button>
        );
      })}
    </div>
  );
}
