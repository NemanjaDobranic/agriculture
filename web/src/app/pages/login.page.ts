import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { I18n } from '../core/i18n';
import { Role } from '../core/models';
import { Store } from '../core/store';
import { LanguageSwitch } from '../shared/language-switch';

/** One demo account per role. */
const ACCOUNTS: { userId: string; role: Role }[] = [
  { userId: 'u1', role: 'producer' },
  { userId: 'u3', role: 'advisor' },
  { userId: 'u5', role: 'admin' },
];

@Component({
  selector: 'app-login',
  imports: [LanguageSwitch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="login">
      <div class="login-top">
        <div class="brand"><span class="logo" aria-hidden="true"></span>{{ t('app.name') }}</div>
        <app-language-switch />
      </div>

      <h1>{{ t('login.title') }}</h1>
      <p class="muted">{{ t('login.subtitle') }}</p>

      <div class="accounts">
        @for (account of accounts; track account.userId) {
          <button type="button" class="card account" (click)="enter(account.userId)">
            <span class="badge">{{ t('role.' + account.role) }}</span>
            <strong>{{ store.userName(account.userId) }}</strong>
            <span class="muted">{{ t('login.' + account.role) }}</span>
            <span class="go">{{ t('login.enter', { name: store.userName(account.userId) }) }} →</span>
          </button>
        }
      </div>

      <p class="muted note">{{ t('app.tagline') }}. {{ t('login.note') }}</p>
    </main>
  `,
})
export class LoginPage {
  protected readonly t = inject(I18n).t as (key: string, params?: Record<string, string | number>) => string;
  protected readonly store = inject(Store);
  private readonly router = inject(Router);

  protected readonly accounts = ACCOUNTS;

  protected enter(userId: string): void {
    this.store.signIn(userId);
    void this.router.navigate(['/dashboard']);
  }
}
