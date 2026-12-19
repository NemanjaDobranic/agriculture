import { Injectable } from '@angular/core';
import { Api, ApiError, SESSION_KEY } from './api';
import { DEMO_PASSWORD, LANDS, LandRecord, USERS, generateReadings } from './demo-data';
import { AdminUser, Land, LandInput, MIN_PASSWORD_LENGTH, Overview, Reading, Role, Session, User } from './models';
import { averageSeries, lastHours, summarize } from './stats';

/**
 * Stand-in for the Flask API, used only by the static demo build.
 * It applies the same rules as api/app.py, but state lives in memory and resets on reload.
 */
@Injectable()
export class DemoApi extends Api {
  private accounts: User[] = [...USERS];
  private readonly passwords = new Map<number, string>(USERS.map((u) => [u.id, DEMO_PASSWORD]));
  private records: LandRecord[] = [...LANDS];
  private readonly series = new Map<number, Reading[]>();

  private get user(): User {
    const session: Session = JSON.parse(sessionStorage.getItem(SESSION_KEY)!);
    // The role may have been changed by an administrator since sign-in.
    return this.accounts.find((u) => u.id === session.user.id) ?? session.user;
  }

  private visible(): LandRecord[] {
    const user = this.user;
    if (user.role === 'admin') return this.records;
    return this.records.filter((l) => (user.role === 'advisor' ? l.advisorId === user.id : l.ownerId === user.id));
  }

  private history(land: LandRecord): Reading[] {
    let series = this.series.get(land.id);
    if (!series) this.series.set(land.id, (series = generateReadings(land)));
    return series;
  }

  private full(land: LandRecord): Land {
    const name = (id: number | null) => this.accounts.find((u) => u.id === id)?.name ?? null;
    return { ...land, ownerName: name(land.ownerId) ?? '', advisorName: name(land.advisorId), latest: this.history(land).at(-1)! };
  }

  /** The account an administrator is acting on; they cannot act on their own. */
  private other(userId: number): User {
    if (userId === this.user.id) throw new ApiError(409);
    const user = this.accounts.find((u) => u.id === userId);
    if (!user) throw new ApiError(404);
    return user;
  }

  async login(email: string, password: string): Promise<Session> {
    const user = this.accounts.find((u) => u.email === email.trim().toLowerCase());
    if (!user || this.passwords.get(user.id) !== password) throw new ApiError(401);
    return { token: 'demo', user };
  }

  async register(name: string, email: string, password: string): Promise<Session> {
    email = email.trim().toLowerCase();
    if (name.trim().length < 2 || password.length < MIN_PASSWORD_LENGTH) throw new ApiError(400);
    if (this.accounts.some((u) => u.email === email)) throw new ApiError(409);
    const user: User = { id: Math.max(...this.accounts.map((u) => u.id)) + 1, name: name.trim(), email, role: 'producer' };
    this.accounts = [...this.accounts, user];
    this.passwords.set(user.id, password);
    return { token: 'demo', user };
  }

  async changePassword(current: string, next: string): Promise<void> {
    if (this.passwords.get(this.user.id) !== current) throw new ApiError(403);
    if (next.length < MIN_PASSWORD_LENGTH) throw new ApiError(400);
    this.passwords.set(this.user.id, next);
  }

  async users(): Promise<AdminUser[]> {
    return this.accounts
      .map((u) => ({
        ...u,
        owned: this.records.filter((l) => l.ownerId === u.id).length,
        advised: this.records.filter((l) => l.advisorId === u.id).length,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async setRole(userId: number, role: Role): Promise<void> {
    const user = this.other(userId);
    if (role !== 'producer' && this.records.some((l) => l.ownerId === userId)) throw new ApiError(409);
    if (role !== 'advisor') this.releaseAdvised(userId);
    this.accounts = this.accounts.map((u) => (u === user ? { ...u, role } : u));
  }

  async resetPassword(userId: number): Promise<string> {
    const user = this.other(userId);
    const password = crypto.randomUUID().slice(0, 12);
    this.passwords.set(user.id, password);
    return password;
  }

  async removeUser(userId: number): Promise<void> {
    const user = this.other(userId);
    if (this.records.some((l) => l.ownerId === userId)) throw new ApiError(409);
    this.releaseAdvised(userId);
    this.accounts = this.accounts.filter((u) => u !== user);
  }

  private releaseAdvised(userId: number): void {
    this.records = this.records.map((l) => (l.advisorId === userId ? { ...l, advisorId: null } : l));
  }

  async lands(): Promise<Land[]> {
    return this.visible()
      .map((l) => this.full(l))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async overview(): Promise<Overview> {
    const all = this.visible().map((l) => this.history(l));
    const temp = averageSeries(all, 'airTemp', 168);
    const humidity = averageSeries(all, 'airHumidity', 168);
    const dayAverage = (metric: 'airTemp' | 'soilMoisture') =>
      all.length ? all.reduce((sum, s) => sum + summarize(lastHours(s, 24), metric).avg, 0) / all.length : 0;
    return {
      trend: temp.map(([t, airTemp], i) => ({ t, airTemp, airHumidity: humidity[i][1] })),
      airTemp24: dayAverage('airTemp'),
      soilMoisture24: dayAverage('soilMoisture'),
    };
  }

  async readings(landId: number, hours: number): Promise<Reading[]> {
    const land = this.visible().find((l) => l.id === landId);
    if (!land) throw new ApiError(404);
    return lastHours(this.history(land), hours);
  }

  async advisors(): Promise<User[]> {
    return this.accounts.filter((u) => u.role === 'advisor');
  }

  async saveLand(input: LandInput, id?: number): Promise<Land> {
    let land: LandRecord;
    if (id === undefined) {
      land = { ...input, id: Math.max(0, ...this.records.map((l) => l.id)) + 1, ownerId: this.user.id, advisorId: null };
      this.records = [...this.records, land];
    } else {
      land = { ...this.records.find((l) => l.id === id)!, ...input };
      this.records = this.records.map((l) => (l.id === id ? land : l));
      this.series.delete(id);
    }
    return this.full(land);
  }

  async removeLand(id: number): Promise<void> {
    this.records = this.records.filter((l) => l.id !== id);
  }

  async assignAdvisor(id: number, advisorId: number | null): Promise<Land> {
    const land = { ...this.records.find((l) => l.id === id)!, advisorId };
    this.records = this.records.map((l) => (l.id === id ? land : l));
    return this.full(land);
  }
}
