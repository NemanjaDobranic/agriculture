import { Metric } from '../core/models';

/** Colours shared by every chart, matched to the CSS variables in styles.scss. */
export const C = {
  text: '#1f2a1c',
  muted: '#55604f',
  grid: 'rgba(31, 42, 28, 0.1)',
  panel: '#fffdf7',
  green: '#2f7d4f',
  /** Sky: air humidity. */
  teal: '#2a7fb8',
  /** Sun: air temperature. */
  amber: '#c9820a',
  /** Clay: soil temperature. */
  red: '#b4532a',
  violet: '#6b5ca5',
  /** Water: soil moisture. */
  blue: '#0f766e',
  lime: '#7a9a1a',
  danger: '#b3261e',
  neutral: 'rgba(31, 42, 28, 0.22)',
};

export const METRIC_COLOR: Record<Metric, string> = {
  airTemp: C.amber,
  soilTemp: C.red,
  airHumidity: C.teal,
  soilMoisture: C.blue,
  wind: C.violet,
  light: C.lime,
};

export const PALETTE = [C.green, C.amber, C.teal, C.red, C.violet, C.lime, C.blue, '#8a6d3b'];

/** Cold to hot, for the temperature heatmap. */
export const HEAT = ['#2c5f8a', '#6aa6a0', '#e6d98a', '#e09a3a', '#b4432a'];

export const axisStyle = {
  axisLine: { lineStyle: { color: C.grid } },
  axisTick: { show: false },
  axisLabel: { color: C.muted, fontSize: 11 },
  splitLine: { lineStyle: { color: C.grid } },
};

export const tooltipStyle = {
  backgroundColor: '#fffdf7',
  borderColor: '#d9d2bf',
  textStyle: { color: C.text, fontSize: 12 },
  extraCssText: 'box-shadow: 0 6px 18px rgba(31, 42, 28, 0.12);',
};

export const legendStyle = {
  textStyle: { color: C.muted, fontSize: 12 },
  icon: 'roundRect',
  itemWidth: 12,
  itemHeight: 8,
};

/** Vertical gradient fill for area charts. */
export function fade(color: string, from = 0.28): object {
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
