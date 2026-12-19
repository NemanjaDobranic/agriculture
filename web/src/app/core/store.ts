import { Injectable, computed, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { LANDS, USERS, generateReadings } from './demo-data';
import { Land, Reading, User } from './models';

const SESSION_KEY = 'agromonitor.user';

/**
 * In-memory application state.
 * shortcut: data lives in the browser and resets on reload; swap this class for
 * HTTP calls to the Flask API when the client is connected to a real backend.
 */
@Injectable({ providedIn: 'root' })
export class Store {
  readonly users = USERS;
  readonly advisors = USERS.filter((u) => u.role === 'advisor');

  readonly user = signal<User | null>(USERS.find((u) => u.id === sessionStorage.getItem(SESSION_KEY)) ?? null);
  private readonly allLands = signal<Land[]>(LANDS);
  private readonly cache = new Map<number, Reading[]>();

  /** Plots the signed-in user is allowed to see. */
  readonly lands = computed(() => {
    const user = this.user();
    if (!user) return [];
    const lands = this.allLands();
    if (user.role === 'admin') return lands;
    if (user.role === 'advisor') return lands.filter((l) => l.advisorId === user.id);
    return lands.filter((l) => l.ownerId === user.id);
  });

  signIn(userId: string): void {
    const user = USERS.find((u) => u.id === userId) ?? null;
    this.user.set(user);
    if (user) sessionStorage.setItem(SESSION_KEY, user.id);
  }

  signOut(): void {
    this.user.set(null);
    sessionStorage.removeItem(SESSION_KEY);
  }

  userName(id: string | null): string {
    return USERS.find((u) => u.id === id)?.name ?? '';
  }

  land(id: number): Land | undefined {
    return this.lands().find((l) => l.id === id);
  }

  /** 30 days of hourly readings; generated once per plot. */
  readings(land: Land): Reading[] {
    let series = this.cache.get(land.id);
    if (!series) {
      series = generateReadings(land);
      this.cache.set(land.id, series);
    }
    return series;
  }

  save(land: Omit<Land, 'id' | 'ownerId' | 'advisorId'>, id?: number): void {
    const user = this.user();
    if (!user) return;
    this.allLands.update((lands) => {
      if (id !== undefined) return lands.map((l) => (l.id === id ? { ...l, ...land } : l));
      const nextId = Math.max(0, ...lands.map((l) => l.id)) + 1;
      return [...lands, { ...land, id: nextId, ownerId: user.id, advisorId: null }];
    });
    if (id !== undefined) this.cache.delete(id);
  }

  remove(id: number): void {
    this.allLands.update((lands) => lands.filter((l) => l.id !== id));
    this.cache.delete(id);
  }

  assignAdvisor(id: number, advisorId: string | null): void {
    this.allLands.update((lands) => lands.map((l) => (l.id === id ? { ...l, advisorId } : l)));
  }
}

export const signedIn: CanActivateFn = () => (inject(Store).user() ? true : inject(Router).createUrlTree(['/login']));
