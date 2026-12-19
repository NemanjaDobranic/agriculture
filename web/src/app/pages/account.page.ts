import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Api, statusOf } from '../core/api';
import { I18n } from '../core/i18n';
import { MIN_PASSWORD_LENGTH } from '../core/models';
import { Store } from '../core/store';

type Message = 'account.saved' | 'account.wrongCurrent' | 'account.tooShort' | 'error.generic';

@Component({
  selector: 'app-account',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>{{ t('account.title') }}</h1>
        @if (store.user(); as user) {
          <p class="muted">{{ t('account.subtitle', { email: user.email }) }} · {{ t('role.' + user.role) }}</p>
        }
      </div>
    </header>

    <form class="panel stack narrow-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <h2>{{ t('account.password') }}</h2>
      <label class="field">
        <span>{{ t('account.current') }}</span>
        <input type="password" formControlName="current" autocomplete="current-password" />
      </label>
      <label class="field">
        <span>{{ t('account.next') }}</span>
        <input type="password" formControlName="next" autocomplete="new-password" />
        <small class="muted">{{ t('login.passwordHint', { count: minPassword }) }}</small>
      </label>
      @if (message(); as key) {
        <p [class.error]="key !== 'account.saved'" [class.success]="key === 'account.saved'" role="status">{{ t(key, { count: minPassword }) }}</p>
      }
      <div><button type="submit" class="btn primary" [disabled]="busy()">{{ t('account.save') }}</button></div>
    </form>
  `,
})
export class AccountPage {
  protected readonly t = inject(I18n).t as (key: string, params?: Record<string, string | number>) => string;
  protected readonly store = inject(Store);
  private readonly api = inject(Api);

  protected readonly minPassword = MIN_PASSWORD_LENGTH;
  protected readonly busy = signal(false);
  protected readonly message = signal<Message | null>(null);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    current: ['', Validators.required],
    next: ['', [Validators.required, Validators.minLength(MIN_PASSWORD_LENGTH)]],
  });

  protected async submit(): Promise<void> {
    const { current, next } = this.form.getRawValue();
    if (this.form.controls.next.invalid) {
      this.message.set('account.tooShort');
      return;
    }
    this.busy.set(true);
    this.message.set(null);
    try {
      await this.api.changePassword(current, next);
      this.form.reset();
      this.message.set('account.saved');
    } catch (error) {
      const status = statusOf(error);
      this.message.set(status === 403 ? 'account.wrongCurrent' : status === 400 ? 'account.tooShort' : 'error.generic');
    } finally {
      this.busy.set(false);
    }
  }
}
