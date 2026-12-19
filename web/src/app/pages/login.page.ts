import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { DEMO_PASSWORD, USERS } from '../core/demo-data';
import { I18n } from '../core/i18n';
import { Store } from '../core/store';
import { LanguageSwitch } from '../shared/language-switch';

/** One demo account per role; the same accounts are seeded by the API. */
const ACCOUNTS = [USERS[0], USERS[2], USERS[4]];

@Component({
  selector: 'app-login',
  imports: [LanguageSwitch, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="login">
      <div class="login-top">
        <div class="brand"><span class="logo" aria-hidden="true"></span>{{ t('app.name') }}</div>
        <app-language-switch />
      </div>

      <h1>{{ t('login.title') }}</h1>
      <p class="muted">{{ t('login.subtitle') }}</p>

      <form class="card signin" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <label class="field">
          <span>{{ t('login.email') }}</span>
          <input type="email" formControlName="email" autocomplete="username" />
        </label>
        <label class="field">
          <span>{{ t('login.password') }}</span>
          <input type="password" formControlName="password" autocomplete="current-password" />
        </label>
        <button type="submit" class="btn primary" [disabled]="busy()">{{ t('login.submit') }}</button>
        @if (problem(); as key) {
          <p class="error wide" role="alert">{{ t(key) }}</p>
        }
      </form>

      <h2>{{ t('login.demo') }}</h2>
      <p class="muted">{{ t('login.demoHint', { password: demoPassword }) }}</p>
      <div class="accounts">
        @for (account of accounts; track account.id) {
          <button type="button" class="card account" [disabled]="busy()" (click)="enter(account.email)">
            <span class="badge">{{ t('role.' + account.role) }}</span>
            <strong>{{ account.name }}</strong>
            <span class="muted">{{ t('login.' + account.role) }}</span>
            <span class="go">{{ t('login.enter', { name: account.name }) }} →</span>
          </button>
        }
      </div>

      <p class="muted note">{{ t('app.tagline') }}. {{ t('login.note') }}</p>
    </main>
  `,
})
export class LoginPage {
  protected readonly t = inject(I18n).t as (key: string, params?: Record<string, string | number>) => string;
  private readonly store = inject(Store);
  private readonly router = inject(Router);

  protected readonly accounts = ACCOUNTS;
  protected readonly demoPassword = DEMO_PASSWORD;
  protected readonly busy = signal(false);
  /** Translation key of the message to show, if any. */
  protected readonly problem = signal<'login.invalid' | 'error.offline' | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  protected enter(email: string): void {
    this.form.setValue({ email, password: DEMO_PASSWORD });
    void this.submit();
  }

  protected async submit(): Promise<void> {
    if (this.form.invalid) {
      this.problem.set('login.invalid');
      return;
    }
    const { email, password } = this.form.getRawValue();
    this.busy.set(true);
    this.problem.set(null);
    try {
      await this.store.signIn(email, password);
      await this.router.navigate(['/dashboard']);
    } catch {
      // The interceptor sets `offline` when the server could not be reached; anything else is a refusal.
      this.problem.set(this.store.offline() ? 'error.offline' : 'login.invalid');
    } finally {
      this.busy.set(false);
    }
  }
}
