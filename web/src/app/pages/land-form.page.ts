import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { I18n } from '../core/i18n';
import { CROPS, CropKey, LandType, MUNICIPALITIES } from '../core/models';
import { Store } from '../core/store';
import { Icon } from '../shared/icon';
import { MapMarker, PlotMap } from '../shared/plot-map';

@Component({
  selector: 'app-land-form',
  imports: [ReactiveFormsModule, RouterLink, Icon, PlotMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="back" routerLink="/lands"><app-icon name="back" />{{ t('detail.back') }}</a>
    <header class="page-head">
      <h1>{{ t(editing() ? 'form.editTitle' : 'form.addTitle') }}</h1>
    </header>

    <form class="panel form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <div class="fields">
        <label class="field wide">
          <span>{{ t('form.name') }}</span>
          <input type="text" formControlName="name" [attr.aria-invalid]="invalid('name')" />
          @if (invalid('name')) {
            <small class="error">{{ t(form.controls.name.hasError('required') ? 'form.required' : 'form.minLength') }}</small>
          }
        </label>

        <label class="field">
          <span>{{ t('form.municipality') }}</span>
          <select formControlName="municipality">
            @for (name of municipalities; track name) {
              <option [value]="name">{{ name }}</option>
            }
          </select>
        </label>
        <label class="field">
          <span>{{ t('form.place') }}</span>
          <input type="text" formControlName="place" [attr.aria-invalid]="invalid('place')" />
          @if (invalid('place')) {
            <small class="error">{{ t('form.required') }}</small>
          }
        </label>

        <label class="field">
          <span>{{ t('form.crop') }}</span>
          <select formControlName="crop">
            @for (key of crops; track key) {
              <option [value]="key">{{ t('crop.' + key) }}</option>
            }
          </select>
        </label>
        <label class="field">
          <span>{{ t('form.type') }}</span>
          <select formControlName="type">
            <option value="open">{{ t('type.open') }}</option>
            <option value="protected">{{ t('type.protected') }}</option>
          </select>
        </label>

        @for (field of numbers; track field.name) {
          <label class="field" [class.wide]="field.name === 'areaM2'">
            <span>{{ t(field.label) }}</span>
            <input type="number" inputmode="decimal" [formControlName]="field.name" [attr.aria-invalid]="invalid(field.name)" />
            @if (invalid(field.name)) {
              <small class="error">{{ t(field.error) }}</small>
            }
          </label>
        }
      </div>

      <fieldset class="location">
        <legend>{{ t('map.pick') }}</legend>
        <p class="muted">{{ t('map.pickHint') }}</p>
        <app-plot-map [markers]="pin()" [pickable]="true" [label]="t('map.pick')" (picked)="place($event)" />
        <div class="coords">
          @for (field of coords; track field.name) {
            <label class="field">
              <span>{{ t(field.label) }}</span>
              <input type="number" inputmode="decimal" step="0.0001" [formControlName]="field.name" [attr.aria-invalid]="invalid(field.name)" />
              @if (invalid(field.name)) {
                <small class="error">{{ t(field.error) }}</small>
              }
            </label>
          }
        </div>
      </fieldset>

      <div class="form-actions">
        @if (failed()) {
          <p class="error" role="alert">{{ t('error.generic') }}</p>
        }
        <a class="btn" routerLink="/lands">{{ t('form.cancel') }}</a>
        <button type="submit" class="btn primary" [disabled]="saving()">{{ t('form.save') }}</button>
      </div>
    </form>
  `,
})
export class LandFormPage implements OnInit {
  /** Present on the edit route only. */
  readonly id = input<string>();

  protected readonly t = inject(I18n).t as (key: string) => string;
  private readonly store = inject(Store);
  private readonly router = inject(Router);

  protected readonly crops = CROPS;
  protected readonly municipalities = MUNICIPALITIES;
  protected readonly editing = computed(() => this.id() !== undefined);
  protected readonly saving = signal(false);
  protected readonly failed = signal(false);

  protected readonly numbers = [
    { name: 'areaM2', label: 'form.area', error: 'form.positive' },
    { name: 'expectedYield', label: 'form.expected', error: 'form.positive' },
    { name: 'realizedYield', label: 'form.realized', error: 'form.positive' },
  ] as const;
  protected readonly coords = [
    { name: 'lat', label: 'form.lat', error: 'form.lat.range' },
    { name: 'lng', label: 'form.lng', error: 'form.lng.range' },
  ] as const;

  private readonly positive = [Validators.required, Validators.min(0.0001)];
  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(3)]],
    municipality: [MUNICIPALITIES[0]],
    place: ['', Validators.required],
    crop: ['wheat' as CropKey],
    type: ['open' as LandType],
    areaM2: [null as number | null, this.positive],
    expectedYield: [null as number | null, this.positive],
    realizedYield: [null as number | null, this.positive],
    lat: [43.9 as number | null, [Validators.required, Validators.min(-90), Validators.max(90)]],
    lng: [17.8 as number | null, [Validators.required, Validators.min(-180), Validators.max(180)]],
  });

  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  /** The plot's position on the map; follows the coordinate fields. */
  protected readonly pin = computed<MapMarker[]>(() => {
    const { lat, lng, name } = this.value();
    if (typeof lat !== 'number' || typeof lng !== 'number' || Math.abs(lat) > 90 || Math.abs(lng) > 180) return [];
    return [{ lat, lng, label: name || this.t('map.pick'), tone: 'ok' }];
  });

  async ngOnInit(): Promise<void> {
    if (!this.editing()) return;
    // After a reload the plots are not in memory yet. A failure is reported by the HTTP interceptor.
    if (!this.store.lands().length) await this.store.loadLands().catch(() => undefined);
    const land = this.store.land(Number(this.id()));
    if (land) this.form.patchValue(land);
  }

  protected place(position: { lat: number; lng: number }): void {
    this.form.patchValue(position);
    this.form.controls.lat.markAsDirty();
  }

  protected invalid(name: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[name];
    return control.invalid && control.touched;
  }

  protected async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    this.saving.set(true);
    this.failed.set(false);
    try {
      await this.store.save(
        {
          ...value,
          // Validators guarantee these are numbers once the form is valid.
          areaM2: value.areaM2!,
          expectedYield: value.expectedYield!,
          realizedYield: value.realizedYield!,
          lat: value.lat!,
          lng: value.lng!,
        },
        this.editing() ? Number(this.id()) : undefined,
      );
      await this.router.navigate(['/lands']);
    } catch {
      // Stay on the form so the input is not lost.
      this.failed.set(true);
    } finally {
      this.saving.set(false);
    }
  }
}
