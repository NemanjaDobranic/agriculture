import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18n } from '../core/i18n';
import { CROPS, CropKey, Land, LandType } from '../core/models';
import { Store } from '../core/store';
import { Icon } from '../shared/icon';
import { DRY_THRESHOLD } from './dashboard.page';

type SortKey = 'name' | 'municipality' | 'crop' | 'areaM2' | 'expectedYield' | 'realizedYield' | 'realization' | 'moisture' | 'airTemp';

interface Row {
  land: Land;
  crop: string;
  realization: number;
  moisture: number;
  airTemp: number;
}

@Component({
  selector: 'app-lands',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>{{ t('lands.title') }}</h1>
        <p class="muted">{{ t('lands.subtitle', { count: rows().length }) }}</p>
      </div>
      @if (role() === 'producer') {
        <a class="btn primary" routerLink="/lands/new"><app-icon name="plus" />{{ t('nav.addLand') }}</a>
      }
    </header>

    <section class="panel">
      <div class="filters">
        <input type="search" [placeholder]="t('lands.search')" [attr.aria-label]="t('lands.search')" [value]="query()" (input)="query.set($any($event.target).value)" />
        <select [attr.aria-label]="t('col.type')" (change)="type.set($any($event.target).value)">
          <option value="">{{ t('lands.allTypes') }}</option>
          <option value="open">{{ t('type.open') }}</option>
          <option value="protected">{{ t('type.protected') }}</option>
        </select>
        <select [attr.aria-label]="t('col.crop')" (change)="crop.set($any($event.target).value)">
          <option value="">{{ t('lands.allCrops') }}</option>
          @for (key of crops; track key) {
            <option [value]="key">{{ t('crop.' + key) }}</option>
          }
        </select>
      </div>

      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              @for (col of columns; track col.key) {
                <th [class.num]="col.num" [attr.aria-sort]="sortKey() === col.key ? (ascending() ? 'ascending' : 'descending') : null">
                  <button type="button" class="sort" (click)="sortBy(col.key)">
                    {{ t(col.label) }}
                    <span aria-hidden="true">{{ sortKey() === col.key ? (ascending() ? '▲' : '▼') : '' }}</span>
                  </button>
                </th>
              }
              @if (role() === 'admin') {
                <th>{{ t('col.owner') }}</th>
              }
              <th>{{ t('col.advisor') }}</th>
              <th>{{ t('col.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            @for (row of rows(); track row.land.id) {
              <tr>
                <td>
                  <a class="strong" [routerLink]="['/lands', row.land.id]">{{ row.land.name }}</a>
                  <span class="sub">{{ t('type.' + row.land.type) }}</span>
                </td>
                <td>{{ row.land.municipality }}<span class="sub">{{ row.land.place }}</span></td>
                <td>{{ row.crop }}</td>
                <td class="num">{{ i18n.num(row.land.areaM2 / 10000, 2) }} {{ t('unit.ha') }}</td>
                <td class="num">{{ i18n.num(row.land.expectedYield) }}</td>
                <td class="num">{{ i18n.num(row.land.realizedYield) }}</td>
                <td class="num">
                  <span class="meter" [class.low]="row.realization < 100">
                    <span [style.width.%]="meterWidth(row.realization)"></span>
                  </span>
                  {{ i18n.num(row.realization, 1) }}%
                </td>
                <td class="num" [class.dry]="row.moisture < dry">{{ i18n.num(row.moisture, 1) }}%</td>
                <td class="num">{{ i18n.num(row.airTemp, 1) }} °C</td>
                @if (role() === 'admin') {
                  <td>{{ row.land.ownerName }}</td>
                }
                <td>
                  @if (role() === 'admin') {
                    <select [attr.aria-label]="t('col.advisor')" (change)="assign(row.land, $any($event.target).value)">
                      <option value="" [selected]="!row.land.advisorId">{{ t('advisor.none') }}</option>
                      @for (advisor of store.advisors(); track advisor.id) {
                        <option [value]="advisor.id" [selected]="advisor.id === row.land.advisorId">{{ advisor.name }}</option>
                      }
                    </select>
                  } @else {
                    {{ row.land.advisorName || t('advisor.none') }}
                  }
                </td>
                <td class="actions">
                  <a class="btn small" [routerLink]="['/lands', row.land.id]">{{ t('action.analytics') }}</a>
                  @if (role() !== 'advisor') {
                    <a class="btn small" [routerLink]="['/lands', row.land.id, 'edit']">{{ t('action.edit') }}</a>
                    <button type="button" class="btn small danger" (click)="remove(row.land)">{{ t('action.delete') }}</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td class="muted" colspan="12" [attr.aria-busy]="!store.loaded()">
                  {{ t(!store.loaded() ? 'state.loading' : store.lands().length ? 'lands.empty' : 'dash.empty.' + role()) }}
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
})
export class LandsPage {
  protected readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t as (key: string, params?: Record<string, string | number>) => string;
  protected readonly store = inject(Store);

  protected readonly crops = CROPS;
  protected readonly dry = DRY_THRESHOLD;
  protected readonly columns: { key: SortKey; label: string; num?: boolean }[] = [
    { key: 'name', label: 'col.name' },
    { key: 'municipality', label: 'col.municipality' },
    { key: 'crop', label: 'col.crop' },
    { key: 'areaM2', label: 'col.area', num: true },
    { key: 'expectedYield', label: 'col.expected', num: true },
    { key: 'realizedYield', label: 'col.realized', num: true },
    { key: 'realization', label: 'col.realization', num: true },
    { key: 'moisture', label: 'col.moisture', num: true },
    { key: 'airTemp', label: 'col.airTemp', num: true },
  ];

  protected readonly role = computed(() => this.store.user()?.role);
  protected readonly query = signal('');
  protected readonly type = signal<LandType | ''>('');
  protected readonly crop = signal<CropKey | ''>('');
  protected readonly sortKey = signal<SortKey>('name');
  protected readonly ascending = signal(true);

  protected readonly rows = computed<Row[]>(() => {
    const query = this.query().trim().toLowerCase();
    const type = this.type();
    const crop = this.crop();
    const rows = this.store
      .lands()
      .filter((land) => (!type || land.type === type) && (!crop || land.crop === crop))
      .map((land) => ({
        land,
        crop: this.t('crop.' + land.crop),
        realization: (land.realizedYield / land.expectedYield) * 100,
        moisture: land.latest.soilMoisture,
        airTemp: land.latest.airTemp,
      }))
      .filter((row) => !query || [row.land.name, row.land.place, row.land.municipality, row.crop].some((text) => text.toLowerCase().includes(query)));

    const key = this.sortKey();
    const direction = this.ascending() ? 1 : -1;
    const value = (row: Row): string | number =>
      key === 'crop' || key === 'realization' || key === 'moisture' || key === 'airTemp' ? row[key] : row.land[key];
    return rows.sort((a, b) => {
      const x = value(a);
      const y = value(b);
      return (typeof x === 'string' ? x.localeCompare(y as string, this.i18n.locale()) : x - (y as number)) * direction;
    });
  });

  constructor() {
    // A failed request is reported by the HTTP interceptor.
    this.store.loadLands().catch(() => undefined);
  }

  protected sortBy(key: SortKey): void {
    if (this.sortKey() === key) this.ascending.update((v) => !v);
    else {
      this.sortKey.set(key);
      this.ascending.set(true);
    }
  }

  /** 80%..120% of plan mapped onto the bar, so small differences are visible. */
  protected meterWidth(realization: number): number {
    return Math.min(100, Math.max(4, ((realization - 80) / 40) * 100));
  }

  protected remove(land: Land): void {
    if (confirm(this.t('action.confirmDelete', { name: land.name }))) this.store.remove(land.id).catch(() => undefined);
  }

  protected assign(land: Land, advisorId: string): void {
    this.store.assignAdvisor(land.id, advisorId ? Number(advisorId) : null).catch(() => undefined);
  }
}
