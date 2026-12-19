import { Injectable } from '@angular/core';
import { Api, SESSION_KEY } from './api';
import { DEMO_PASSWORD, LANDS, LandRecord, USERS, generateReadings } from './demo-data';
import { Land, LandInput, Overview, Reading, Session, User } from './models';
import { averageSeries, lastHours, summarize } from './stats';

/**
 * Stand-in for the Flask API, used only by the static demo build.
 * State lives in memory and resets on reload.
 */
@Injectable()
export class DemoApi extends Api {
  private records: LandRecord[] = [...LANDS];
  private readonly series = new Map<number, Reading[]>();

  private get user(): User {
    const session: Session = JSON.parse(sessionStorage.getItem(SESSION_KEY)!);
    return session.user;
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
    const name = (id: number | null) => USERS.find((u) => u.id === id)?.name ?? null;
    return { ...land, ownerName: name(land.ownerId) ?? '', advisorName: name(land.advisorId), latest: this.history(land).at(-1)! };
  }

  async login(email: string, password: string): Promise<Session> {
    const user = USERS.find((u) => u.email === email.trim().toLowerCase());
    if (!user || password !== DEMO_PASSWORD) throw new Error('Wrong email or password');
    return { token: 'demo', user };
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
    if (!land) throw new Error('Plot not found');
    return lastHours(this.history(land), hours);
  }

  async advisors(): Promise<User[]> {
    return USERS.filter((u) => u.role === 'advisor');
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
