import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { I18n } from '../core/i18n';

@Component({
  selector: 'app-language-switch',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="segmented small" role="group" aria-label="Language">
      <button type="button" [class.active]="i18n.lang() === 'en'" (click)="i18n.use('en')">EN</button>
      <button type="button" [class.active]="i18n.lang() === 'sr'" (click)="i18n.use('sr')">SR</button>
    </div>
  `,
})
export class LanguageSwitch {
  protected readonly i18n = inject(I18n);
}
