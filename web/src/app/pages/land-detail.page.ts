import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { EChartsCoreOption } from 'echarts/core';
import { Api } from '../core/api';
import { I18n } from '../core/i18n';
import { METRICS, METRIC_UNIT, Metric, Reading } from '../core/models';
import { hourlyGrid, lastHours, summarize } from '../core/stats';
import { Store } from '../core/store';
import { C, HEAT, METRIC_COLOR, axisStyle, fade, legendStyle, tooltipStyle } from '../shared/chart-theme';
import { Icon } from '../shared/icon';
import { ChartDirective } from '../shared/chart.directive';

const RANGES = [24, 168, 720] as const;
type Range = (typeof RANGES)[number];

/** Metrics drawn on the main timeline; wind and light have their own chart. */
const TIMELINE: Metric[] = ['airTemp', 'soilTemp', 'airHumidity', 'soilMoisture'];
const GAUGES: { metric: Metric; min: number; max: number }[] = [
  { metric: 'airTemp', min: -10, max: 45 },
  { metric: 'airHumidity', min: 0, max: 100 },
  { metric: 'soilMoisture', min: 0, max: 100 },
  { metric: 'wind', min: 0, max: 15 },
];

@Component({
  selector: 'app-land-detail',
  imports: [ChartDirective, RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="back" routerLink="/lands"><app-icon name="back" />{{ t('detail.back') }}</a>

    @if (land(); as land) {
      <header class="page-head">
        <div>
          <h1>{{ land.name }}</h1>
          <p class="muted">
            {{ land.place }}, {{ land.municipality }} · {{ t('crop.' + land.crop) }} · {{ t('type.' + land.type) }} ·
            {{ i18n.num(land.areaM2 / 10000, 2) }} {{ t('unit.ha') }}
          </p>
        </div>
        <div class="segmented" role="group" [attr.aria-label]="t('detail.range')">
          @for (hours of ranges; track hours) {
            <button type="button" [class.active]="range() === hours" (click)="range.set(hours)">{{ t('range.' + hours) }}</button>
          }
        </div>
      </header>

      <section class="panel">
        <div class="panel-head">
          <div>
            <h2>{{ t('detail.timeline') }}</h2>
            <p class="muted">{{ t('detail.timeline.note') }}</p>
          </div>
          <div class="chips">
            @for (metric of timeline; track metric) {
              <button type="button" class="chip" [class.off]="!shown().has(metric)" [style.--chip]="color[metric]" (click)="toggle(metric)">
                {{ t('metric.' + metric) }}
              </button>
            }
          </div>
        </div>
        <div class="chart tall" [appChart]="timelineOption()"></div>
      </section>

      <section class="panel">
        <h2>{{ t('detail.now') }}</h2>
        <div class="gauges">
          @for (gauge of gaugeOptions(); track $index) {
            <div class="chart gauge" [appChart]="gauge"></div>
          }
        </div>
      </section>

      <div class="pair">
        <section class="panel">
          <h2>{{ t('detail.heatmap') }}</h2>
          <p class="muted">{{ t('detail.heatmap.note') }}</p>
          <div class="chart" [appChart]="heatmapOption()"></div>
        </section>
        <section class="panel">
          <h2>{{ t('detail.lightWind') }}</h2>
          <p class="muted">{{ t('range.' + range()) }}</p>
          <div class="chart" [appChart]="lightWindOption()"></div>
        </section>
      </div>

      <section class="panel">
        <h2>{{ t('detail.stats') }}</h2>
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th></th>
                <th class="num">{{ t('stat.last') }}</th>
                <th class="num">{{ t('stat.min') }}</th>
                <th class="num">{{ t('stat.avg') }}</th>
                <th class="num">{{ t('stat.max') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (row of stats(); track row.metric) {
                <tr>
                  <td><span class="swatch" [style.background]="color[row.metric]"></span>{{ t('metric.' + row.metric) }}</td>
                  <td class="num strong">{{ fmt(row.last, row.metric) }}</td>
                  <td class="num">{{ fmt(row.min, row.metric) }}</td>
                  <td class="num">{{ fmt(row.avg, row.metric) }}</td>
                  <td class="num">{{ fmt(row.max, row.metric) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    } @else {
      @if (store.loaded()) {
        <p class="panel muted">{{ t('detail.notFound') }}</p>
      } @else {
        <p class="panel muted" aria-busy="true">{{ t('state.loading') }}</p>
      }
    }
  `,
})
export class LandDetailPage {
  /** Route parameter, bound by the router. */
  readonly id = input.required<string>();

  protected readonly i18n = inject(I18n);
  // Template keys are built at runtime ('crop.' + key), so accept plain strings here.
  protected readonly t = this.i18n.t as (key: string, params?: Record<string, string | number>) => string;
  protected readonly store = inject(Store);

  protected readonly ranges = RANGES;
  protected readonly timeline = TIMELINE;
  protected readonly color = METRIC_COLOR;
  protected readonly range = signal<Range>(168);
  protected readonly shown = signal<ReadonlySet<Metric>>(new Set(TIMELINE));

  protected readonly land = computed(() => this.store.land(Number(this.id())));
  /** The full 30-day history; the period switch slices it without another request. */
  private readonly all = signal<Reading[]>([]);

  constructor() {
    const api = inject(Api);
    // A failed request is reported by the HTTP interceptor; the page keeps its empty state.
    if (!this.store.lands().length) this.store.loadLands().catch(() => undefined);
    effect(() => {
      this.all.set([]);
      api
        .readings(Number(this.id()), 720)
        .then((readings) => this.all.set(readings))
        .catch(() => undefined);
    });
  }
  private readonly readings = computed(() => lastHours(this.all(), this.range()));

  protected readonly stats = computed(() => METRICS.map((metric) => ({ metric, ...summarize(this.readings(), metric) })));

  protected toggle(metric: Metric): void {
    this.shown.update((current) => {
      const next = new Set(current);
      if (!next.delete(metric)) next.add(metric);
      return next;
    });
  }

  protected fmt(value: number, metric: Metric): string {
    return `${this.i18n.num(value, metric === 'light' ? 0 : 1)} ${METRIC_UNIT[metric]}`;
  }

  private timeLabel = (value: number): string =>
    this.range() === 24
      ? this.i18n.date(value, { hour: '2-digit', minute: '2-digit' })
      : this.i18n.date(value, { day: 'numeric', month: 'short' });

  private tooltipTime = (value: number): string =>
    this.i18n.date(value, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  protected readonly timelineOption = computed<EChartsCoreOption>(() => {
    const readings = this.readings();
    const shown = this.shown();
    return {
      tooltip: {
        trigger: 'axis',
        ...tooltipStyle,
        axisPointer: { type: 'cross', lineStyle: { color: C.muted }, crossStyle: { color: C.muted }, label: { show: false } },
      },
      grid: { left: 48, right: 48, top: 16, bottom: 72 },
      dataZoom: [
        { type: 'inside' },
        {
          type: 'slider',
          height: 26,
          bottom: 12,
          borderColor: C.grid,
          backgroundColor: 'transparent',
          fillerColor: 'rgba(47, 125, 79, 0.16)',
          handleStyle: { color: C.green, borderColor: C.green },
          moveHandleStyle: { color: C.green },
          dataBackground: { lineStyle: { color: C.muted }, areaStyle: { color: C.grid } },
          textStyle: { color: C.muted },
          labelFormatter: (v: number) => this.timeLabel(v),
        },
      ],
      xAxis: {
        type: 'time',
        ...axisStyle,
        splitLine: { show: false },
        axisLabel: { ...axisStyle.axisLabel, formatter: this.timeLabel },
        axisPointer: { label: { show: true, formatter: (p: { value: number }) => this.tooltipTime(p.value) } },
      },
      yAxis: [
        { type: 'value', scale: true, ...axisStyle, axisLabel: { ...axisStyle.axisLabel, formatter: '{value} °C' } },
        { type: 'value', min: 0, max: 100, ...axisStyle, splitLine: { show: false }, axisLabel: { ...axisStyle.axisLabel, formatter: '{value} %' } },
      ],
      series: TIMELINE.filter((metric) => shown.has(metric)).map((metric) => {
        const percent = METRIC_UNIT[metric] === '%';
        return {
          name: this.t('metric.' + metric),
          type: 'line',
          smooth: true,
          showSymbol: false,
          yAxisIndex: percent ? 1 : 0,
          data: readings.map((r) => [r.t, r[metric]]),
          lineStyle: { width: 2, color: METRIC_COLOR[metric] },
          itemStyle: { color: METRIC_COLOR[metric] },
          areaStyle: metric === 'airTemp' || metric === 'soilMoisture' ? { color: fade(METRIC_COLOR[metric], 0.22) } : undefined,
          tooltip: { valueFormatter: (v: number) => this.fmt(v, metric) },
        };
      }),
    };
  });

  protected readonly gaugeOptions = computed<EChartsCoreOption[]>(() => {
    const now = this.all()[this.all().length - 1];
    if (!now) return [];
    return GAUGES.map(({ metric, min, max }) => ({
      series: [
        {
          type: 'gauge',
          min,
          max,
          startAngle: 210,
          endAngle: -30,
          radius: '92%',
          center: ['50%', '58%'],
          progress: { show: true, width: 12, roundCap: true, itemStyle: { color: METRIC_COLOR[metric] } },
          axisLine: { roundCap: true, lineStyle: { width: 12, color: [[1, C.grid]] } },
          pointer: { show: false },
          axisTick: { show: false },
          splitLine: { show: false },
          axisLabel: { show: false },
          title: { offsetCenter: [0, '62%'], color: C.muted, fontSize: 12 },
          detail: {
            offsetCenter: [0, '2%'],
            color: C.text,
            fontSize: 24,
            fontWeight: 600,
            formatter: (v: number) => this.fmt(v, metric),
          },
          data: [{ value: now[metric], name: this.t('metric.' + metric) }],
        },
      ],
    }));
  });

  protected readonly heatmapOption = computed<EChartsCoreOption>(() => {
    const { cells, dayStarts } = hourlyGrid(this.all(), 'airTemp', 14);
    if (!cells.length) return {};
    const values = cells.map((c) => c.value);
    return {
      tooltip: {
        ...tooltipStyle,
        formatter: (p: { value: [number, number, number] }) =>
          `${this.i18n.date(dayStarts[p.value[1]], { day: 'numeric', month: 'short' })}, ${String(p.value[0]).padStart(2, '0')}:00<br><b>${this.fmt(p.value[2], 'airTemp')}</b>`,
      },
      grid: { left: 58, right: 16, top: 8, bottom: 76 },
      xAxis: {
        type: 'category',
        data: Array.from({ length: 24 }, (_, h) => h),
        ...axisStyle,
        splitLine: { show: false },
        axisLabel: { ...axisStyle.axisLabel, interval: 2, formatter: (h: string) => `${String(h).padStart(2, '0')}h` },
      },
      yAxis: {
        type: 'category',
        data: dayStarts.map((d) => this.i18n.date(d, { day: 'numeric', month: 'short' })),
        ...axisStyle,
        splitLine: { show: false },
        axisLabel: { ...axisStyle.axisLabel, interval: 1 },
      },
      visualMap: {
        min: Math.floor(Math.min(...values)),
        max: Math.ceil(Math.max(...values)),
        calculable: true,
        orient: 'horizontal',
        left: 'center',
        bottom: 0,
        itemHeight: 160,
        itemWidth: 10,
        textStyle: { color: C.muted, fontSize: 11 },
        formatter: (v: number) => `${Math.round(v)} °C`,
        inRange: { color: HEAT },
      },
      series: [
        {
          type: 'heatmap',
          data: cells.map((c) => [c.hour, c.day, c.value]),
          itemStyle: { borderColor: C.panel, borderWidth: 2, borderRadius: 3 },
          emphasis: { itemStyle: { borderColor: C.text, borderWidth: 1 } },
        },
      ],
    };
  });

  protected readonly lightWindOption = computed<EChartsCoreOption>(() => {
    const readings = this.readings();
    return {
      tooltip: { trigger: 'axis', ...tooltipStyle, axisPointer: { lineStyle: { color: C.muted } } },
      legend: { ...legendStyle, top: 0, right: 0 },
      grid: { left: 52, right: 44, top: 36, bottom: 28 },
      xAxis: { type: 'time', ...axisStyle, splitLine: { show: false }, axisLabel: { ...axisStyle.axisLabel, formatter: this.timeLabel } },
      yAxis: [
        { type: 'value', ...axisStyle, axisLabel: { ...axisStyle.axisLabel, formatter: (v: number) => this.i18n.num(v) } },
        { type: 'value', ...axisStyle, splitLine: { show: false }, axisLabel: { ...axisStyle.axisLabel, formatter: '{value} m/s' } },
      ],
      series: [
        {
          name: this.t('metric.light'),
          type: 'line',
          smooth: true,
          showSymbol: false,
          data: readings.map((r) => [r.t, r.light]),
          lineStyle: { width: 0 },
          itemStyle: { color: C.green },
          areaStyle: { color: fade(C.green, 0.55) },
          tooltip: { valueFormatter: (v: number) => this.fmt(v, 'light') },
        },
        {
          name: this.t('metric.wind'),
          type: 'line',
          smooth: true,
          showSymbol: false,
          yAxisIndex: 1,
          data: readings.map((r) => [r.t, r.wind]),
          lineStyle: { width: 2, color: C.violet },
          itemStyle: { color: C.violet },
          tooltip: { valueFormatter: (v: number) => this.fmt(v, 'wind') },
        },
      ],
    };
  });
}
