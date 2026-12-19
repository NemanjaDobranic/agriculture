import { AdminUser, Land, LandInput, Overview, Reading, Role, Session, User } from './models';

export const SESSION_KEY = 'agromonitor.session';

/**
 * Everything the client asks the backend for.
 * `HttpApi` talks to the Flask API; `DemoApi` answers in the browser for the static demo build.
 */
/** A refused request; `status` is the HTTP status the server answered with. */
export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`Request failed with status ${status}`);
  }
}

/** HTTP status of a failed API call, or 0 when the server could not be reached. */
export function statusOf(error: unknown): number {
  return (error as { status?: number } | null)?.status ?? 0;
}

export abstract class Api {
  abstract login(email: string, password: string): Promise<Session>;
  abstract register(name: string, email: string, password: string): Promise<Session>;
  abstract changePassword(current: string, next: string): Promise<void>;
  abstract users(): Promise<AdminUser[]>;
  abstract setRole(userId: number, role: Role): Promise<void>;
  /** Returns the temporary password, shown to the administrator once. */
  abstract resetPassword(userId: number): Promise<string>;
  abstract removeUser(userId: number): Promise<void>;
  abstract lands(): Promise<Land[]>;
  abstract overview(): Promise<Overview>;
  abstract readings(landId: number, hours: number): Promise<Reading[]>;
  abstract advisors(): Promise<User[]>;
  abstract saveLand(input: LandInput, id?: number): Promise<Land>;
  abstract removeLand(id: number): Promise<void>;
  abstract assignAdvisor(id: number, advisorId: number | null): Promise<Land>;
}
