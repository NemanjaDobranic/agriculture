import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { I18n } from './core/i18n';
import { Store } from './core/store';
import { Icon, Logo } from './shared/icon';
import { LanguageSwitch } from './shared/language-switch';

/** Layout for signed-in pages: side navigation on wide screens, a bottom bar on phones. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LanguageSwitch, Icon, Logo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="shell">
      <aside class="sidebar">
        <a class="brand" routerLink="/dashboard"><app-logo />{{ t('app.name') }}</a>

        <nav [attr.aria-label]="t('nav.main')">
          <a routerLink="/dashboard" routerLinkActive="active"><app-icon name="overview" /><span>{{ t('nav.dashboard') }}</span></a>
          <a routerLink="/lands" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">
            <app-icon name="plots" /><span>{{ t('nav.lands') }}</span>
          </a>
          @if (store.user()?.role === 'producer') {
            <a routerLink="/lands/new" routerLinkActive="active"><app-icon name="plus" /><span>{{ t('nav.addLand') }}</span></a>
          }
          @if (store.user()?.role === 'admin') {
            <a routerLink="/users" routerLinkActive="active"><app-icon name="users" /><span>{{ t('nav.users') }}</span></a>
          }
          <a routerLink="/account" routerLinkActive="active"><app-icon name="account" /><span>{{ t('nav.account') }}</span></a>
        </nav>

        <div class="sidebar-foot">
          <app-language-switch />
          @if (store.user(); as user) {
            <div class="who">
              <strong>{{ user.name }}</strong>
              <span>{{ t('role.' + user.role) }}</span>
            </div>
          }
          <button type="button" class="signout" (click)="signOut()"><app-icon name="signout" />{{ t('nav.signOut') }}</button>
        </div>
      </aside>

      <div class="main">
        @if (store.offline()) {
          <p class="banner" role="alert">{{ t('error.offline') }}</p>
        }
        <main class="content">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
})
export class ShellComponent {
  protected readonly t = inject(I18n).t as (key: string) => string;
  protected readonly store = inject(Store);
  private readonly router = inject(Router);

  protected signOut(): void {
    this.store.signOut();
    void this.router.navigate(['/login']);
  }
}
