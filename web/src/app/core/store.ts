import { Injectable, computed, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Api, SESSION_KEY } from './api';
import { Land, LandInput, Session, User } from './models';

function storedSession(): Session | null {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null');
  } catch {
    return null;
  }
}

/** Client state: the session and the plots loaded from the API. */
@Injectable({ providedIn: 'root' })
export class Store {
  private readonly api = inject(Api);

  readonly session = signal<Session | null>(storedSession());
  readonly user = computed(() => this.session()?.user ?? null);
  /** Plots the signed-in user is allowed to see; the API decides which. */
  readonly lands = signal<Land[]>([]);
  readonly advisors = signal<User[]>([]);
  /** True after a request failed because the API could not be reached. */
  readonly offline = signal(false);
  /** False until the plots have been fetched once for this session. */
  readonly loaded = signal(false);

  async signIn(email: string, password: string): Promise<void> {
    this.start(await this.api.login(email, password));
  }

  async register(name: string, email: string, password: string): Promise<void> {
    this.start(await this.api.register(name, email, password));
  }

  private start(session: Session): void {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    this.session.set(session);
  }

  signOut(): void {
    sessionStorage.removeItem(SESSION_KEY);
    this.session.set(null);
    this.lands.set([]);
    this.advisors.set([]);
    this.loaded.set(false);
  }

  async loadLands(): Promise<void> {
    this.lands.set(await this.api.lands());
    this.loaded.set(true);
    if (this.user()?.role === 'admin' && !this.advisors().length) this.advisors.set(await this.api.advisors());
  }

  land(id: number): Land | undefined {
    return this.lands().find((l) => l.id === id);
  }

  async save(input: LandInput, id?: number): Promise<void> {
    await this.api.saveLand(input, id);
    await this.loadLands();
  }

  async remove(id: number): Promise<void> {
    await this.api.removeLand(id);
    this.lands.update((lands) => lands.filter((l) => l.id !== id));
  }

  async assignAdvisor(id: number, advisorId: number | null): Promise<void> {
    const updated = await this.api.assignAdvisor(id, advisorId);
    this.lands.update((lands) => lands.map((l) => (l.id === id ? updated : l)));
  }
}

export const adminOnly: CanActivateFn = () => (inject(Store).user()?.role === 'admin' ? true : inject(Router).createUrlTree(['/dashboard']));

export const signedIn: CanActivateFn = () => (inject(Store).session() ? true : inject(Router).createUrlTree(['/login']));
