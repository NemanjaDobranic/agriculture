import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { EChartsCoreOption } from 'echarts/core';
import { I18n } from '../core/i18n';
import { Land } from '../core/models';
import { averageSeries, lastHours, summarize } from '../core/stats';
import { Store } from '../core/store';
import { C, PALETTE, axisStyle, fade, legendStyle, tooltipStyle } from '../shared/chart-theme';
import { ChartDirective } from '../shared/chart.directive';

/** Soil moisture below this is flagged as dry. */
export const DRY_THRESHOLD = 35;
const HOT_THRESHOLD = 30;

interface Alert {
  land: Land;
  text: string;
  tone: 'warn' | 'danger';
}

@Component({
  selector: 'app-dashboard',
  imports: [ChartDirective, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>{{ t('dash.title') }}</h1>
        <p class="muted">{{ t('dash.subtitle') }}</p>
      </div>
    </header>

    <section class="kpis">
      <article class="card kpi">
        <span class="kpi-label">{{ t('kpi.plots') }}</span>
        <strong>{{ lands().length }}</strong>
        <span class="muted">{{ i18n.num(totalArea(), 2) }} {{ t('unit.ha') }} · {{ t('kpi.area') }}</span>
      </article>
      <article class="card kpi">
        <span class="kpi-label">{{ t('kpi.airTemp') }}</span>
        <strong class="amber">{{ i18n.num(avgAirTemp(), 1) }} <small>°C</small></strong>
        <span class="muted">{{ t('kpi.last24h') }}</span>
      </article>
      <article class="card kpi">
        <span class="kpi-label">{{ t('kpi.soilMoisture') }}</span>
        <strong class="blue">{{ i18n.num(avgMoisture(), 1) }} <small>%</small></strong>
        <span class="muted">{{ t('kpi.last24h') }}</span>
      </article>
      <article class="card kpi">
        <span class="kpi-label">{{ t('kpi.yield') }}</span>
        <strong [class.green]="realization() >= 100" [class.red]="realization() < 100">{{ i18n.num(realization(), 1) }} <small>%</small></strong>
        <span class="muted">{{ t('kpi.vsExpected') }}</span>
      </article>
    </section>

    <section class="grid two">
      <article class="card">
        <h2>{{ t('chart.trend') }}</h2>
        <p class="muted">{{ t('chart.trend.note') }}</p>
        <div class="chart" [appChart]="trendOption()"></div>
      </article>
      <article class="card">
        <h2>{{ t('chart.crops') }}</h2>
        <p class="muted">{{ t('unit.ha') }}</p>
        <div class="chart" [appChart]="cropOption()"></div>
      </article>
    </section>

    <section class="grid two">
      <article class="card">
        <h2>{{ t('chart.yield') }}</h2>
        <p class="muted">{{ t('unit.kg') }}</p>
        <div class="chart" [appChart]="yieldOption()"></div>
      </article>
      <article class="card">
        <h2>{{ t('chart.moisture') }}</h2>
        <p class="muted">{{ t('chart.moisture.note') }}</p>
        <div class="chart" [appChart]="moistureOption()"></div>
      </article>
    </section>

    <section class="card">
      <h2>{{ t('alerts.title') }}</h2>
      @if (alerts().length) {
        <ul class="alerts">
          @for (alert of alerts(); track alert.land.id + alert.text) {
            <li>
              <span class="dot" [class.danger]="alert.tone === 'danger'"></span>
              <a [routerLink]="['/lands', alert.land.id]">{{ alert.land.name }}</a>
              <span class="muted">{{ alert.text }}</span>
            </li>
          }
        </ul>
      } @else {
        <p class="muted">{{ t('alerts.none') }}</p>
      }
    </section>
  `,
})
export class DashboardPage {
  protected readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;
  private readonly store = inject(Store);

  protected readonly lands = this.store.lands;
  private readonly series = computed(() => this.lands().map((land) => ({ land, readings: this.store.readings(land) })));

  protected readonly totalArea = computed(() => this.lands().reduce((sum, l) => sum + l.areaM2, 0) / 10_000);
  protected readonly avgAirTemp = computed(() => this.dayAverage('airTemp'));
  protected readonly avgMoisture = computed(() => this.dayAverage('soilMoisture'));
  protected readonly realization = computed(() => {
    const expected = this.lands().reduce((sum, l) => sum + l.expectedYield, 0);
    const realized = this.lands().reduce((sum, l) => sum + l.realizedYield, 0);
    return expected ? (realized / expected) * 100 : 0;
  });

  protected readonly alerts = computed<Alert[]>(() => {
    const alerts: Alert[] = [];
    for (const { land, readings } of this.series()) {
      const now = readings[readings.length - 1];
      if (now.soilMoisture < DRY_THRESHOLD) {
        alerts.push({ land, tone: 'danger', text: this.t('alerts.dry', { value: this.i18n.num(now.soilMoisture, 1) }) });
      }
      if (now.airTemp > HOT_THRESHOLD) {
        alerts.push({ land, tone: 'danger', text: this.t('alerts.hot', { value: this.i18n.num(now.airTemp, 1) }) });
      }
      const gap = 100 - (land.realizedYield / land.expectedYield) * 100;
      if (gap >= 5) alerts.push({ land, tone: 'warn', text: this.t('alerts.yield', { value: this.i18n.num(gap, 1) }) });
    }
    return alerts;
  });

  protected readonly trendOption = computed<EChartsCoreOption>(() => {
    const all = this.series().map((s) => s.readings);
    const temp = averageSeries(all, 'airTemp', 168);
    const humidity = averageSeries(all, 'airHumidity', 168);
    return {
      tooltip: { trigger: 'axis', ...tooltipStyle, axisPointer: { lineStyle: { color: C.muted } } },
      legend: { ...legendStyle, top: 0, right: 0 },
      grid: { left: 44, right: 44, top: 36, bottom: 28 },
      xAxis: {
        type: 'time',
        ...axisStyle,
        splitLine: { show: false },
        axisLabel: { ...axisStyle.axisLabel, formatter: (v: number) => this.i18n.date(v, { day: 'numeric', month: 'short' }) },
      },
      yAxis: [
        { type: 'value', scale: true, ...axisStyle, axisLabel: { ...axisStyle.axisLabel, formatter: '{value} °C' } },
        { type: 'value', scale: true, ...axisStyle, splitLine: { show: false }, axisLabel: { ...axisStyle.axisLabel, formatter: '{value} %' } },
      ],
      series: [
        {
          name: this.t('metric.airTemp'),
          type: 'line',
          smooth: true,
          showSymbol: false,
          data: temp,
          lineStyle: { width: 2.5, color: C.amber },
          itemStyle: { color: C.amber },
          areaStyle: { color: fade(C.amber) },
          tooltip: { valueFormatter: (v: number) => `${this.i18n.num(v, 1)} °C` },
        },
        {
          name: this.t('metric.airHumidity'),
          type: 'line',
          smooth: true,
          showSymbol: false,
          yAxisIndex: 1,
          data: humidity,
          lineStyle: { width: 2, color: C.teal },
          itemStyle: { color: C.teal },
          tooltip: { valueFormatter: (v: number) => `${this.i18n.num(v, 1)} %` },
        },
      ],
    };
  });

  protected readonly cropOption = computed<EChartsCoreOption>(() => {
    const byCrop = new Map<string, number>();
    for (const land of this.lands()) {
      const name = this.t(`crop.${land.crop}`);
      byCrop.set(name, (byCrop.get(name) ?? 0) + land.areaM2 / 10_000);
    }
    const data = [...byCrop].map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 })).sort((a, b) => b.value - a.value);
    return {
      color: PALETTE,
      tooltip: { trigger: 'item', ...tooltipStyle, valueFormatter: (v: number) => `${this.i18n.num(v, 2)} ${this.t('unit.ha')}` },
      legend: { ...legendStyle, orient: 'vertical', right: 0, top: 'middle' },
      series: [
        {
          type: 'pie',
          radius: ['52%', '78%'],
          center: ['36%', '50%'],
          padAngle: 3,
          itemStyle: { borderRadius: 6 },
          label: { show: true, position: 'center', formatter: () => `${this.i18n.num(this.totalArea(), 2)}\n${this.t('unit.ha')}`, color: C.text, fontSize: 20, fontWeight: 600, lineHeight: 26 },
          emphasis: { scale: true, scaleSize: 6 },
          data,
        },
      ],
    };
  });

  protected readonly yieldOption = computed<EChartsCoreOption>(() => {
    const lands = this.lands();
    return {
      tooltip: { trigger: 'axis', ...tooltipStyle, axisPointer: { type: 'shadow' }, valueFormatter: (v: number) => `${this.i18n.num(v)} ${this.t('unit.kg')}` },
      legend: { ...legendStyle, top: 0, right: 0 },
      grid: { left: 52, right: 12, top: 36, bottom: 56 },
      xAxis: { type: 'category', data: lands.map((l) => l.name), ...axisStyle, splitLine: { show: false }, axisLabel: { ...axisStyle.axisLabel, interval: 0, rotate: 24 } },
      yAxis: { type: 'value', ...axisStyle, axisLabel: { ...axisStyle.axisLabel, formatter: (v: number) => this.i18n.num(v) } },
      series: [
        {
          name: this.t('chart.yield.expected'),
          type: 'bar',
          barGap: '10%',
          barMaxWidth: 18,
          data: lands.map((l) => l.expectedYield),
          itemStyle: { color: 'rgba(148, 163, 184, 0.45)', borderRadius: [4, 4, 0, 0] },
        },
        {
          name: this.t('chart.yield.realized'),
          type: 'bar',
          barMaxWidth: 18,
          data: lands.map((l) => ({
            value: l.realizedYield,
            itemStyle: { color: l.realizedYield >= l.expectedYield ? C.green : C.amber, borderRadius: [4, 4, 0, 0] },
          })),
          itemStyle: { color: C.green },
        },
      ],
    };
  });

  protected readonly moistureOption = computed<EChartsCoreOption>(() => {
    const rows = this.series()
      .map(({ land, readings }) => ({ name: land.name, value: readings[readings.length - 1].soilMoisture }))
      .sort((a, b) => a.value - b.value);
    return {
      tooltip: { trigger: 'axis', ...tooltipStyle, axisPointer: { type: 'shadow' }, valueFormatter: (v: number) => `${this.i18n.num(v, 1)} %` },
      grid: { left: 124, right: 36, top: 28, bottom: 28 },
      xAxis: { type: 'value', min: 0, max: 100, ...axisStyle, axisLabel: { ...axisStyle.axisLabel, formatter: '{value} %' } },
      yAxis: { type: 'category', data: rows.map((r) => r.name), ...axisStyle, splitLine: { show: false } },
      series: [
        {
          type: 'bar',
          barMaxWidth: 14,
          data: rows.map((r) => ({ value: r.value, itemStyle: { color: r.value < DRY_THRESHOLD ? C.red : r.value < 50 ? C.amber : C.blue, borderRadius: [0, 6, 6, 0] } })),
          label: { show: true, position: 'right', color: C.muted, fontSize: 11, formatter: (p: { value: number }) => this.i18n.num(p.value, 1) },
          markLine: {
            symbol: 'none',
            lineStyle: { color: C.red, type: 'dashed' },
            label: { color: C.red, formatter: this.t('threshold.dry'), position: 'end' },
            data: [{ xAxis: DRY_THRESHOLD }],
          },
        },
      ],
    };
  });

  private dayAverage(metric: 'airTemp' | 'soilMoisture'): number {
    const series = this.series();
    if (!series.length) return 0;
    return series.reduce((sum, s) => sum + summarize(lastHours(s.readings, 24), metric).avg, 0) / series.length;
  }
}
