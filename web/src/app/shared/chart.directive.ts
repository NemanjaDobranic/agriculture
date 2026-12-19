import { Directive, ElementRef, OnDestroy, effect, inject, input } from '@angular/core';
import { BarChart, GaugeChart, HeatmapChart, LineChart, PieChart } from 'echarts/charts';
import {
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  TooltipComponent,
  VisualMapComponent,
} from 'echarts/components';
import * as echarts from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsCoreOption } from 'echarts/core';

echarts.use([
  LineChart,
  BarChart,
  PieChart,
  GaugeChart,
  HeatmapChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  DataZoomComponent,
  VisualMapComponent,
  MarkLineComponent,
  CanvasRenderer,
]);

/** Renders an ECharts option into the host element and keeps it sized to it. */
@Directive({ selector: '[appChart]' })
export class ChartDirective implements OnDestroy {
  readonly appChart = input.required<EChartsCoreOption>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly chart = echarts.init(this.host);
  private readonly resize = new ResizeObserver(() => this.chart.resize());

  constructor() {
    this.resize.observe(this.host);
    const animation = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const textStyle = { fontFamily: "'Public Sans Variable', sans-serif" };
    // notMerge: a new option replaces the old one, so removed series disappear.
    effect(() => this.chart.setOption({ animation, textStyle, ...this.appChart() }, true));
  }

  ngOnDestroy(): void {
    this.resize.disconnect();
    this.chart.dispose();
  }
}
