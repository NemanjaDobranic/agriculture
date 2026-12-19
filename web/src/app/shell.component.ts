import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { I18n } from './core/i18n';
import { Store } from './core/store';
import { LanguageSwitch } from './shared/language-switch';

/** Layout for signed-in pages: sidebar navigation and a top bar. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LanguageSwitch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="shell">
      <aside class="sidebar">
        <div class="brand"><span class="logo" aria-hidden="true"></span>{{ t('app.name') }}</div>
        <nav>
          <a routerLink="/dashboard" routerLinkActive="active">{{ t('nav.dashboard') }}</a>
          <a routerLink="/lands" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">{{ t('nav.lands') }}</a>
          @if (store.user()?.role === 'producer') {
            <a routerLink="/lands/new" routerLinkActive="active">{{ t('nav.addLand') }}</a>
          }
        </nav>
      </aside>

      <div class="main">
        <header class="topbar">
          <app-language-switch />
          @if (store.user(); as user) {
            <div class="who">
              <strong>{{ user.name }}</strong>
              <span class="badge">{{ t('role.' + user.role) }}</span>
            </div>
          }
          <button type="button" class="btn small" (click)="signOut()">{{ t('nav.signOut') }}</button>
        </header>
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
