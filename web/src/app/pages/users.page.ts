import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Api, statusOf } from '../core/api';
import { I18n } from '../core/i18n';
import { AdminUser, ROLES, Role } from '../core/models';
import { Store } from '../core/store';

interface Notice {
  tone: 'info' | 'error';
  text: string;
  note?: string;
}

@Component({
  selector: 'app-users',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>{{ t('users.title') }}</h1>
        <p class="muted">{{ t('users.subtitle', { count: users().length }) }}</p>
      </div>
    </header>

    @if (notice(); as notice) {
      <div class="notice" [class.error]="notice.tone === 'error'" role="status">
        <div>
          <p class="strong">{{ notice.text }}</p>
          @if (notice.note) {
            <p>{{ notice.note }}</p>
          }
        </div>
        <button type="button" class="btn small" (click)="this.notice.set(null)">{{ t('users.dismiss') }}</button>
      </div>
    }

    <section class="panel">
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>{{ t('users.col.user') }}</th>
              <th>{{ t('users.col.role') }}</th>
              <th class="num">{{ t('users.col.owned') }}</th>
              <th class="num">{{ t('users.col.advised') }}</th>
              <th>{{ t('col.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            @for (user of users(); track user.id) {
              <tr>
                <td>
                  <span class="strong">{{ user.name }}</span>
                  @if (user.id === me) {
                    <span class="tag">{{ t('users.you') }}</span>
                  }
                  <span class="sub">{{ user.email }}</span>
                </td>
                <td>
                  @if (user.id === me) {
                    {{ t('role.' + user.role) }}
                  } @else {
                    <select [attr.aria-label]="t('users.col.role')" (change)="setRole(user, $any($event.target).value)">
                      @for (role of roles; track role) {
                        <option [value]="role" [selected]="role === user.role">{{ t('role.' + role) }}</option>
                      }
                    </select>
                  }
                </td>
                <td class="num">{{ user.owned }}</td>
                <td class="num">{{ user.advised }}</td>
                <td class="actions">
                  @if (user.id !== me) {
                    <button type="button" class="btn small" (click)="reset(user)">{{ t('users.reset') }}</button>
                    <button type="button" class="btn small danger" (click)="remove(user)">{{ t('users.delete') }}</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td class="muted" colspan="5" aria-busy="true">{{ t('state.loading') }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
})
export class UsersPage {
  protected readonly t = inject(I18n).t as (key: string, params?: Record<string, string | number>) => string;
  private readonly api = inject(Api);

  protected readonly me = inject(Store).user()?.id;
  protected readonly roles = ROLES;
  protected readonly users = signal<AdminUser[]>([]);
  protected readonly notice = signal<Notice | null>(null);

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    // A failed request is reported by the HTTP interceptor.
    await this.api
      .users()
      .then((users) => this.users.set(users))
      .catch(() => undefined);
  }

  /** Runs an administrator action, explains a refusal and refreshes the table either way. */
  private async act(user: AdminUser, action: () => Promise<void>): Promise<void> {
    this.notice.set(null);
    try {
      await action();
    } catch (error) {
      const key = statusOf(error) === 409 ? 'users.ownsPlots' : 'error.generic';
      this.notice.set({ tone: 'error', text: this.t(key, { name: user.name }) });
    }
    await this.load();
  }

  protected setRole(user: AdminUser, role: Role): void {
    void this.act(user, () => this.api.setRole(user.id, role));
  }

  protected reset(user: AdminUser): void {
    void this.act(user, async () => {
      const password = await this.api.resetPassword(user.id);
      this.notice.set({ tone: 'info', text: this.t('users.temp', { name: user.name, password }), note: this.t('users.tempNote') });
    });
  }

  protected remove(user: AdminUser): void {
    if (confirm(this.t('users.confirmDelete', { name: user.name }))) void this.act(user, () => this.api.removeUser(user.id));
  }
}
