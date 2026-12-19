import { Routes } from '@angular/router';
import { adminOnly, signedIn } from './core/store';

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./pages/login.page').then((m) => m.LoginPage) },
  {
    path: '',
    canActivate: [signedIn],
    loadComponent: () => import('./shell.component').then((m) => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', loadComponent: () => import('./pages/dashboard.page').then((m) => m.DashboardPage) },
      { path: 'lands', loadComponent: () => import('./pages/lands.page').then((m) => m.LandsPage) },
      { path: 'lands/new', loadComponent: () => import('./pages/land-form.page').then((m) => m.LandFormPage) },
      { path: 'lands/:id', loadComponent: () => import('./pages/land-detail.page').then((m) => m.LandDetailPage) },
      { path: 'lands/:id/edit', loadComponent: () => import('./pages/land-form.page').then((m) => m.LandFormPage) },
      { path: 'users', canActivate: [adminOnly], loadComponent: () => import('./pages/users.page').then((m) => m.UsersPage) },
      { path: 'account', loadComponent: () => import('./pages/account.page').then((m) => m.AccountPage) },
    ],
  },
  { path: '**', redirectTo: '' },
];
