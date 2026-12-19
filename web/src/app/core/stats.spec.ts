import { LANDS, generateReadings } from './demo-data';
import { Reading } from './models';
import { averageSeries, hourlyGrid, lastHours, summarize } from './stats';

const reading = (t: number, airTemp: number): Reading => ({ t, airTemp, soilTemp: 0, airHumidity: 0, soilMoisture: 0, wind: 0, light: 0 });

describe('stats', () => {
  it('summarizes min, max, average and the latest value', () => {
    const series = [reading(1, 10), reading(2, 20), reading(3, 15)];
    expect(summarize(series, 'airTemp')).toEqual({ min: 10, max: 20, avg: 15, last: 15 });
    expect(summarize([], 'airTemp')).toEqual({ min: 0, max: 0, avg: 0, last: 0 });
  });

  it('keeps only the most recent hours', () => {
    const series = [reading(1, 1), reading(2, 2), reading(3, 3)];
    expect(lastHours(series, 2).map((r) => r.t)).toEqual([2, 3]);
  });

  it('averages several series point by point', () => {
    const a = [reading(1, 10), reading(2, 20)];
    const b = [reading(1, 20), reading(2, 40)];
    expect(averageSeries([a, b], 'airTemp', 2)).toEqual([
      [1, 15],
      [2, 30],
    ]);
  });

  it('builds one heatmap cell per hour', () => {
    const end = new Date(2026, 5, 10, 23).getTime();
    const series = generateReadings(LANDS[0], 3, end);
    const { cells, dayStarts } = hourlyGrid(series, 'airTemp', 3);
    expect(cells.length).toBe(72);
    expect(dayStarts.length).toBe(3);
    expect(cells.every((c) => c.hour >= 0 && c.hour < 24)).toBeTrue();
  });
});

describe('generateReadings', () => {
  const end = new Date(2026, 5, 10, 12).getTime();

  it('is deterministic and hourly', () => {
    const first = generateReadings(LANDS[0], 2, end);
    const second = generateReadings(LANDS[0], 2, end);
    expect(first).toEqual(second);
    expect(first.length).toBe(48);
    expect(first[1].t - first[0].t).toBe(3_600_000);
    expect(first[first.length - 1].t).toBe(end);
  });

  it('stays inside physical ranges', () => {
    for (const land of LANDS) {
      for (const r of generateReadings(land, 30, end)) {
        expect(r.airHumidity).toBeGreaterThanOrEqual(0);
        expect(r.airHumidity).toBeLessThanOrEqual(100);
        expect(r.soilMoisture).toBeGreaterThanOrEqual(0);
        expect(r.soilMoisture).toBeLessThanOrEqual(100);
        expect(r.wind).toBeGreaterThanOrEqual(0);
        expect(r.light).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
