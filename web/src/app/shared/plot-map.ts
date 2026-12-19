import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterNextRender, effect, inject, input, output, viewChild } from '@angular/core';
import * as L from 'leaflet';

export type MarkerTone = 'ok' | 'warn' | 'danger';

export interface MapMarker {
  id?: number;
  lat: number;
  lng: number;
  label: string;
  tone: MarkerTone;
}

/** Matches --ok, --warn and --danger in styles.scss; Leaflet draws on its own layer and cannot read CSS variables. */
const TONE: Record<MarkerTone, string> = { ok: '#2f7d4f', warn: '#b26a00', danger: '#b3261e' };

/**
 * OpenStreetMap view of plot locations.
 * With `pickable`, a click reports the coordinates so a form can place a plot.
 */
@Component({
  selector: 'app-plot-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<div #host class="map" role="application" [attr.aria-label]="label()"></div>',
})
export class PlotMap implements OnDestroy {
  readonly markers = input<MapMarker[]>([]);
  readonly pickable = input(false);
  readonly label = input.required<string>();
  readonly picked = output<{ lat: number; lng: number }>();
  readonly opened = output<number>();

  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private map?: L.Map;
  private layer = L.layerGroup();
  private framed = false;
  private resize?: ResizeObserver;

  constructor() {
    afterNextRender(() => {
      const element = this.host().nativeElement;
      // Roughly Bosnia and Herzegovina until the markers arrive.
      this.map = L.map(element, { scrollWheelZoom: false }).setView([44.1, 17.9], 7);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(this.map);
      this.layer.addTo(this.map);
      this.map.on('click', (event: L.LeafletMouseEvent) => {
        if (this.pickable()) this.picked.emit({ lat: round(event.latlng.lat), lng: round(event.latlng.lng) });
      });
      this.resize = new ResizeObserver(() => this.map?.invalidateSize());
      this.resize.observe(element);
      this.draw(this.markers());
    });
    effect(() => this.draw(this.markers()));
  }

  private draw(markers: MapMarker[]): void {
    if (!this.map) return;
    this.layer.clearLayers();
    for (const marker of markers) {
      const circle = L.circleMarker([marker.lat, marker.lng], {
        radius: 9,
        color: '#fffdf7',
        weight: 2,
        fillColor: TONE[marker.tone],
        fillOpacity: 1,
      }).bindTooltip(marker.label);
      if (marker.id !== undefined) circle.on('click', () => this.opened.emit(marker.id!));
      circle.addTo(this.layer);
    }
    // Frame the markers once; later redraws (a moved pin, a language switch) keep the user's view.
    if (!this.framed && markers.length) {
      this.framed = true;
      const bounds = L.latLngBounds(markers.map((m) => [m.lat, m.lng] as [number, number]));
      this.map.fitBounds(bounds.pad(0.25), { maxZoom: this.pickable() ? 11 : 12 });
    }
  }

  ngOnDestroy(): void {
    this.resize?.disconnect();
    this.map?.remove();
  }
}

const round = (value: number) => Math.round(value * 10000) / 10000;
