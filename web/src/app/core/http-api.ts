import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Api } from './api';
import { AdminUser, Land, LandInput, Overview, Reading, Role, Session, User } from './models';

/** Relative to the page, so the same build works behind any path that proxies `api/`. */
const BASE = 'api';

@Injectable()
export class HttpApi extends Api {
  private readonly http = inject(HttpClient);

  login(email: string, password: string): Promise<Session> {
    return firstValueFrom(this.http.post<Session>(`${BASE}/auth/login`, { email, password }));
  }

  register(name: string, email: string, password: string): Promise<Session> {
    return firstValueFrom(this.http.post<Session>(`${BASE}/auth/register`, { name, email, password }));
  }

  changePassword(current: string, next: string): Promise<void> {
    return firstValueFrom(this.http.put<void>(`${BASE}/me/password`, { current, next }));
  }

  users(): Promise<AdminUser[]> {
    return firstValueFrom(this.http.get<AdminUser[]>(`${BASE}/users`));
  }

  setRole(userId: number, role: Role): Promise<void> {
    return firstValueFrom(this.http.put<void>(`${BASE}/users/${userId}`, { role }));
  }

  async resetPassword(userId: number): Promise<string> {
    const response = await firstValueFrom(this.http.post<{ password: string }>(`${BASE}/users/${userId}/reset-password`, null));
    return response.password;
  }

  removeUser(userId: number): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${BASE}/users/${userId}`));
  }

  lands(): Promise<Land[]> {
    return firstValueFrom(this.http.get<Land[]>(`${BASE}/lands`));
  }

  overview(): Promise<Overview> {
    return firstValueFrom(this.http.get<Overview>(`${BASE}/overview`));
  }

  readings(landId: number, hours: number): Promise<Reading[]> {
    return firstValueFrom(this.http.get<Reading[]>(`${BASE}/lands/${landId}/readings`, { params: { hours } }));
  }

  advisors(): Promise<User[]> {
    return firstValueFrom(this.http.get<User[]>(`${BASE}/advisors`));
  }

  saveLand(input: LandInput, id?: number): Promise<Land> {
    return firstValueFrom(
      id === undefined ? this.http.post<Land>(`${BASE}/lands`, input) : this.http.put<Land>(`${BASE}/lands/${id}`, input),
    );
  }

  removeLand(id: number): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${BASE}/lands/${id}`));
  }

  assignAdvisor(id: number, advisorId: number | null): Promise<Land> {
    return firstValueFrom(this.http.put<Land>(`${BASE}/lands/${id}/advisor`, { advisorId }));
  }
}
