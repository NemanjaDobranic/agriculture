import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { statusOf } from '../core/api';
import { DEMO_PASSWORD, USERS } from '../core/demo-data';
import { I18n } from '../core/i18n';
import { MIN_PASSWORD_LENGTH } from '../core/models';
import { Store } from '../core/store';
import { Icon, Logo } from '../shared/icon';
import { LanguageSwitch } from '../shared/language-switch';

/** One demo account per role; the same accounts are seeded by the API. */
const ACCOUNTS = [USERS[0], USERS[2], USERS[4]];

type Mode = 'signin' | 'register';
type Problem = 'login.invalid' | 'login.emailTaken' | 'login.checkFields' | 'error.offline';

@Component({
  selector: 'app-login',
  imports: [LanguageSwitch, ReactiveFormsModule, Icon, Logo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="entry">
      <aside class="entry-field">
        <div class="brand"><app-logo />{{ t('app.name') }}</div>
        <div class="pitch">
          <p class="pitch-line">{{ t('login.pitch') }}</p>
          <ul>
            <li>{{ t('login.fact.readings') }}</li>
            <li>{{ t('login.fact.roles') }}</li>
            <li>{{ t('login.fact.languages') }}</li>
          </ul>
        </div>
        <p class="fine">{{ t('login.note') }}</p>
      </aside>

      <main class="entry-form">
        <div class="entry-top"><app-language-switch /></div>

        <h1>{{ t(mode() === 'signin' ? 'login.title' : 'login.tab.register') }}</h1>
        @if (mode() === 'signin') {
          <p class="muted">{{ t('login.subtitle') }}</p>
        }

        <div class="segmented fill" role="group">
          <button type="button" [class.active]="mode() === 'signin'" [attr.aria-pressed]="mode() === 'signin'" (click)="switchTo('signin')">
            {{ t('login.tab.signin') }}
          </button>
          <button type="button" [class.active]="mode() === 'register'" [attr.aria-pressed]="mode() === 'register'" (click)="switchTo('register')">
            {{ t('login.tab.register') }}
          </button>
        </div>

        <form class="stack" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          @if (mode() === 'register') {
            <label class="field">
              <span>{{ t('login.name') }}</span>
              <input type="text" formControlName="name" autocomplete="name" />
            </label>
          }
          <label class="field">
            <span>{{ t('login.email') }}</span>
            <input type="email" formControlName="email" autocomplete="username" />
          </label>
          <label class="field">
            <span>{{ t('login.password') }}</span>
            <input type="password" formControlName="password" [autocomplete]="mode() === 'signin' ? 'current-password' : 'new-password'" />
            @if (mode() === 'register') {
              <small class="muted">{{ t('login.passwordHint', { count: minPassword }) }}</small>
            }
          </label>
          @if (problem(); as key) {
            <p class="error" role="alert">{{ t(key, { count: minPassword }) }}</p>
          }
          <button type="submit" class="btn primary large" [disabled]="busy()">
            {{ t(mode() === 'signin' ? 'login.submit' : 'login.register') }}
          </button>
        </form>

        @if (mode() === 'signin') {
          <section class="demo" aria-labelledby="demo-title">
            <h2 id="demo-title">{{ t('login.demo') }}</h2>
            <p class="muted">{{ t('login.demoHint', { password: demoPassword }) }}</p>
            <ul>
              @for (account of accounts; track account.id) {
                <li>
                  <button type="button" [disabled]="busy()" (click)="enter(account.email)" [attr.aria-label]="t('login.enter', { name: account.name })">
                    <span class="who">
                      <strong>{{ account.name }}</strong>
                      <span class="muted">{{ t('login.' + account.role) }}</span>
                    </span>
                    <span class="tag">{{ t('role.' + account.role) }}</span>
                    <app-icon name="arrow" />
                  </button>
                </li>
              }
            </ul>
          </section>
        }
      </main>
    </div>
  `,
})
export class LoginPage {
  protected readonly t = inject(I18n).t as (key: string, params?: Record<string, string | number>) => string;
  private readonly store = inject(Store);
  private readonly router = inject(Router);

  protected readonly accounts = ACCOUNTS;
  protected readonly demoPassword = DEMO_PASSWORD;
  protected readonly minPassword = MIN_PASSWORD_LENGTH;
  protected readonly mode = signal<Mode>('signin');
  protected readonly busy = signal(false);
  protected readonly problem = signal<Problem | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: [''],
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  protected switchTo(mode: Mode): void {
    this.mode.set(mode);
    this.problem.set(null);
  }

  protected enter(email: string): void {
    this.form.patchValue({ email, password: DEMO_PASSWORD });
    void this.submit();
  }

  protected async submit(): Promise<void> {
    const { name, email, password } = this.form.getRawValue();
    const registering = this.mode() === 'register';
    if (this.form.invalid || (registering && (name.trim().length < 2 || password.length < MIN_PASSWORD_LENGTH))) {
      this.problem.set(registering ? 'login.checkFields' : 'login.invalid');
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    try {
      await (registering ? this.store.register(name, email, password) : this.store.signIn(email, password));
      await this.router.navigate(['/dashboard']);
    } catch (error) {
      const status = statusOf(error);
      this.problem.set(status === 409 ? 'login.emailTaken' : status === 400 ? 'login.checkFields' : status === 401 ? 'login.invalid' : 'error.offline');
    } finally {
      this.busy.set(false);
    }
  }
}
