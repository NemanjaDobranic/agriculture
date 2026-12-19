import { Metric, Reading } from './models';

export interface Summary {
  min: number;
  max: number;
  avg: number;
  last: number;
}

const round1 = (v: number) => Math.round(v * 10) / 10;

export function summarize(readings: Reading[], metric: Metric): Summary {
  if (!readings.length) return { min: 0, max: 0, avg: 0, last: 0 };
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  for (const r of readings) {
    const v = r[metric];
    if (v < min) min = v;
    if (v > max) max = v;
    sum += v;
  }
  return { min, max, avg: round1(sum / readings.length), last: readings[readings.length - 1][metric] };
}

/** Readings from the last `hours` hours of the series. */
export function lastHours(readings: Reading[], hours: number): Reading[] {
  return readings.slice(-hours);
}

export interface HeatCell {
  /** Day index, 0 = oldest day shown. */
  day: number;
  hour: number;
  value: number;
}

/** Hour-of-day by day grid for the last `days` days, for a heatmap. */
export function hourlyGrid(readings: Reading[], metric: Metric, days: number): { cells: HeatCell[]; dayStarts: number[] } {
  const slice = readings.slice(-days * 24);
  const dayStarts: number[] = [];
  const cells: HeatCell[] = [];
  for (const r of slice) {
    const d = new Date(r.t);
    const start = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    let day = dayStarts.indexOf(start);
    if (day === -1) day = dayStarts.push(start) - 1;
    cells.push({ day, hour: d.getHours(), value: r[metric] });
  }
  return { cells, dayStarts };
}

/** Average of one metric across several series, aligned by position from the end. */
export function averageSeries(series: Reading[][], metric: Metric, hours: number): [number, number][] {
  const trimmed = series.map((s) => s.slice(-hours)).filter((s) => s.length === hours);
  if (!trimmed.length) return [];
  return trimmed[0].map((r, i) => [r.t, round1(trimmed.reduce((sum, s) => sum + s[i][metric], 0) / trimmed.length)]);
}
