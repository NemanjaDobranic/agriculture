import { Metric } from '../core/models';

/** Colours shared by every chart, matched to the CSS variables in styles.scss. */
export const C = {
  text: '#e6edf3',
  muted: '#8b98a9',
  grid: 'rgba(148, 163, 184, 0.14)',
  panel: '#151c26',
  green: '#34d399',
  teal: '#22d3ee',
  amber: '#fbbf24',
  red: '#f87171',
  violet: '#a78bfa',
  blue: '#60a5fa',
};

export const METRIC_COLOR: Record<Metric, string> = {
  airTemp: C.amber,
  soilTemp: C.red,
  airHumidity: C.teal,
  soilMoisture: C.blue,
  wind: C.violet,
  light: C.green,
};

export const PALETTE = [C.green, C.teal, C.amber, C.violet, C.blue, C.red, '#f472b6', '#a3e635'];

export const axisStyle = {
  axisLine: { lineStyle: { color: C.grid } },
  axisTick: { show: false },
  axisLabel: { color: C.muted, fontSize: 11 },
  splitLine: { lineStyle: { color: C.grid } },
};

export const tooltipStyle = {
  backgroundColor: 'rgba(15, 20, 28, 0.96)',
  borderColor: 'rgba(148, 163, 184, 0.25)',
  textStyle: { color: C.text, fontSize: 12 },
};

export const legendStyle = {
  textStyle: { color: C.muted, fontSize: 12 },
  icon: 'roundRect',
  itemWidth: 12,
  itemHeight: 8,
};

/** Vertical gradient fill for area charts. */
export function fade(color: string, from = 0.35): object {
  return {
    type: 'linear',
    x: 0,
    y: 0,
    x2: 0,
    y2: 1,
    colorStops: [
      { offset: 0, color: withAlpha(color, from) },
      { offset: 1, color: withAlpha(color, 0) },
    ],
  };
}

function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
