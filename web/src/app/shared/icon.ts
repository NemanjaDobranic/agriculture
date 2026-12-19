import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** One stroke weight and one 24 px grid for every icon in the app. */
const PATHS = {
  overview: 'M4 14a8 8 0 0 1 16 0M12 14l4-5M3.5 18h17',
  plots: 'M3 19 8 5h8l5 14H3ZM12 5v14M5.5 12h13',
  plus: 'M12 5v14M5 12h14',
  users: 'M15 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-4A3.5 3.5 0 0 0 4 18.5V20M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM20 20v-1.5a3.5 3.5 0 0 0-2.6-3.4M15 4.2a3.5 3.5 0 0 1 0 6.6',
  account: 'M19 20v-1.5a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4V20M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z',
  signout: 'M9 20H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h3M16 16l4-4-4-4M20 12H9',
  alert: 'M12 4 3 19h18L12 4ZM12 10v4M12 16.6v.4',
  thermometer: 'M10 13.5V5a2 2 0 1 1 4 0v8.5a4 4 0 1 1-4 0Z',
  droplet: 'M12 3s6 6.2 6 10.5a6 6 0 0 1-12 0C6 9.2 12 3 12 3Z',
  sprout: 'M12 20v-8M12 12c0-3-2-5-6-5 0 3 2 5 6 5ZM12 14.5c0-3 2-5 6-5 0 3-2 5-6 5Z',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  back: 'M19 12H5M11 6l-6 6 6 6',
} as const;

export type IconName = keyof typeof PATHS;

@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path [attr.d]="path()" />
    </svg>
  `,
  styles: ':host { display: inline-flex; width: 1.25em; height: 1.25em; flex: none; }',
})
export class Icon {
  readonly name = input.required<IconName>();
  protected readonly path = computed(() => PATHS[this.name()]);
}

/** The AgroMonitor mark: a sun rising over field rows. */
@Component({
  selector: 'app-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 32 32" width="100%" height="100%" fill="none" aria-hidden="true">
      <circle cx="16" cy="13" r="5.5" fill="var(--sun)" />
      <path d="M2 21c7-5 21-5 28 0M5 26c6-4 16-4 22 0M10 30.5c4-2 8-2 12 0" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
    </svg>
  `,
  styles: ':host { display: inline-flex; width: 28px; height: 28px; flex: none; }',
})
export class Logo {}
