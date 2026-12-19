import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { EChartsCoreOption } from 'echarts/core';
import { Api } from '../core/api';
import { I18n } from '../core/i18n';
import { Land, Overview } from '../core/models';
import { Store } from '../core/store';
import { C, PALETTE, axisStyle, fade, legendStyle, tooltipStyle } from '../shared/chart-theme';
import { ChartDirective } from '../shared/chart.directive';
import { Icon } from '../shared/icon';
import { MapMarker, PlotMap } from '../shared/plot-map';

/** Soil moisture below this is flagged as dry. */
export const DRY_THRESHOLD = 35;
/** Below this the soil is drying out but not yet dry. */
const MOIST_THRESHOLD = 50;
const HOT_THRESHOLD = 30;

interface Alert {
  land: Land;
  text: string;
  tone: 'warn' | 'danger';
}

@Component({
  selector: 'app-dashboard',
  imports: [ChartDirective, RouterLink, Icon, PlotMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>{{ t('dash.title') }}</h1>
        <p class="muted">{{ bulletin() || t('dash.subtitle') }}</p>
      </div>
      @if (role() === 'producer') {
        <a class="btn primary" routerLink="/lands/new"><app-icon name="plus" />{{ t('nav.addLand') }}</a>
      }
    </header>

    @if (store.loaded() && !lands().length) {
      <section class="panel empty">
        <h2>{{ t('dash.empty.title') }}</h2>
        <p>{{ t(emptyKey()) }}</p>
        @if (role() === 'producer') {
          <a class="btn primary" routerLink="/lands/new"><app-icon name="plus" />{{ t('nav.addLand') }}</a>
        }
      </section>
    } @else {
      <section class="panel conditions" [attr.aria-busy]="!store.loaded()">
        <div class="reading">
          <span class="reading-label"><app-icon name="plots" />{{ t('kpi.plots') }}</span>
          <strong>{{ lands().length }}</strong>
          <span class="muted">{{ i18n.num(totalArea(), 2) }} {{ t('unit.ha') }} · {{ t('kpi.area') }}</span>
        </div>
        <div class="reading">
          <span class="reading-label"><app-icon name="thermometer" />{{ t('kpi.airTemp') }}</span>
          <strong>{{ i18n.num(avgAirTemp(), 1) }}<small>°C</small></strong>
          <span class="muted">{{ t('kpi.last24h') }}</span>
        </div>
        <div class="reading">
          <span class="reading-label"><app-icon name="droplet" />{{ t('kpi.soilMoisture') }}</span>
          <strong>{{ i18n.num(avgMoisture(), 1) }}<small>%</small></strong>
          <span class="muted">{{ t('kpi.last24h') }}</span>
        </div>
        <div class="reading">
          <span class="reading-label"><app-icon name="sprout" />{{ t('kpi.yield') }}</span>
          <strong [class.below]="realization() < 100">{{ i18n.num(realization(), 1) }}<small>%</small></strong>
          <span class="muted">{{ t('kpi.vsExpected') }}</span>
        </div>
      </section>

      <div class="board">
        <section class="panel wide">
          <h2>{{ t('chart.trend') }}</h2>
          <p class="muted">{{ t('chart.trend.note') }}</p>
          <div class="chart" [appChart]="trendOption()"></div>
        </section>

        <section class="panel narrow">
          <h2>{{ t('alerts.title') }}</h2>
          @if (alerts().length) {
            <ul class="alerts">
              @for (alert of alerts(); track alert.land.id + alert.text) {
                <li [class.danger]="alert.tone === 'danger'">
                  <app-icon name="alert" />
                  <span>
                    <a [routerLink]="['/lands', alert.land.id]">{{ alert.land.name }}</a>
                    <span class="muted">{{ alert.text }}</span>
                  </span>
                </li>
              }
            </ul>
          } @else {
            <p class="muted calm">{{ t('alerts.none') }}</p>
          }
        </section>

        <section class="panel narrow">
          <h2>{{ t('map.title') }}</h2>
          <p class="muted legend">
            {{ t('map.note') }}:
            <span class="key ok">{{ t('map.legend.ok') }}</span>
            <span class="key warn">{{ t('map.legend.warn') }}</span>
            <span class="key danger">{{ t('map.legend.danger') }}</span>
          </p>
          <app-plot-map [markers]="markers()" [label]="t('map.label')" (opened)="open($event)" />
        </section>

        <section class="panel wide">
          <h2>{{ t('chart.moisture') }}</h2>
          <p class="muted">{{ t('chart.moisture.note') }}</p>
          <div class="chart" [appChart]="moistureOption()"></div>
        </section>

        <section class="panel wide">
          <h2>{{ t('chart.yield') }}</h2>
          <p class="muted">{{ t('unit.kg') }}</p>
          <div class="chart" [appChart]="yieldOption()"></div>
        </section>

        <section class="panel narrow">
          <h2>{{ t('chart.crops') }}</h2>
          <p class="muted">{{ t('unit.ha') }}</p>
          <div class="chart" [appChart]="cropOption()"></div>
        </section>
      </div>
    }
  `,
})
export class DashboardPage {
  protected readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;
  protected readonly store = inject(Store);
  private readonly router = inject(Router);
  protected readonly lands = this.store.lands;
  protected readonly role = computed(() => this.store.user()?.role ?? 'producer');

  /** One line under the title, in the manner of a station bulletin. */
  protected readonly bulletin = computed(() => {
    const lands = this.lands();
    if (!lands.length) return '';
    const latest = Math.max(...lands.map((l) => l.latest.t));
    return this.t('dash.bulletin', {
      date: this.i18n.date(latest, { weekday: 'long', day: 'numeric', month: 'long' }),
      count: lands.length,
      time: this.i18n.date(latest, { hour: '2-digit', minute: '2-digit' }),
    });
  });

  protected readonly markers = computed<MapMarker[]>(() =>
    this.lands().map((land) => {
      const moisture = land.latest.soilMoisture;
      return {
        id: land.id,
        lat: land.lat,
        lng: land.lng,
        label: `${land.name} · ${this.i18n.num(moisture, 1)}%`,
        tone: moisture < DRY_THRESHOLD ? 'danger' : moisture < MOIST_THRESHOLD ? 'warn' : 'ok',
      };
    }),
  );

  protected readonly emptyKey = computed(() => `dash.empty.${this.role()}` as const);

  protected open(id: number): void {
    void this.router.navigate(['/lands', id]);
  }
  private readonly overview = signal<Overview | null>(null);

  constructor() {
    // A failed request is reported by the HTTP interceptor; the page keeps its empty state.
    this.store.loadLands().catch(() => undefined);
    inject(Api)
      .overview()
      .then((overview) => this.overview.set(overview))
      .catch(() => undefined);
  }

  protected readonly totalArea = computed(() => this.lands().reduce((sum, l) => sum + l.areaM2, 0) / 10_000);
  protected readonly avgAirTemp = computed(() => this.overview()?.airTemp24 ?? 0);
  protected readonly avgMoisture = computed(() => this.overview()?.soilMoisture24 ?? 0);
  protected readonly realization = computed(() => {
    const expected = this.lands().reduce((sum, l) => sum + l.expectedYield, 0);
    const realized = this.lands().reduce((sum, l) => sum + l.realizedYield, 0);
    return expected ? (realized / expected) * 100 : 0;
  });

  protected readonly alerts = computed<Alert[]>(() => {
    const alerts: Alert[] = [];
    for (const land of this.lands()) {
      const now = land.latest;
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
    const trend = this.overview()?.trend ?? [];
    const temp = trend.map((p) => [p.t, p.airTemp]);
    const humidity = trend.map((p) => [p.t, p.airHumidity]);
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
          label: { show: true, position: 'center', formatter: () => `${this.i18n.num(this.totalArea(), 2)}\n${this.t('unit.ha')}`, color: C.text, fontSize: 20, fontWeight: 600, lineHeight: 26, fontFamily: "'Fraunces Variable', serif" },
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
          itemStyle: { color: C.neutral, borderRadius: [4, 4, 0, 0] },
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
    const rows = this.lands()
      .map((land) => ({ name: land.name, value: land.latest.soilMoisture }))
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
          data: rows.map((r) => ({ value: r.value, itemStyle: { color: r.value < DRY_THRESHOLD ? C.danger : r.value < MOIST_THRESHOLD ? C.amber : C.blue, borderRadius: [0, 6, 6, 0] } })),
          label: { show: true, position: 'right', color: C.muted, fontSize: 11, formatter: (p: { value: number }) => this.i18n.num(p.value, 1) },
          markLine: {
            symbol: 'none',
            lineStyle: { color: C.danger, type: 'dashed' },
            label: { color: C.danger, formatter: this.t('threshold.dry'), position: 'end' },
            data: [{ xAxis: DRY_THRESHOLD }],
          },
        },
      ],
    };
  });
}
