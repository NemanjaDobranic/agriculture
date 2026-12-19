import { Land, LandInput, Overview, Reading, Session, User } from './models';

export const SESSION_KEY = 'agromonitor.session';

/**
 * Everything the client asks the backend for.
 * `HttpApi` talks to the Flask API; `DemoApi` answers in the browser for the static demo build.
 */
export abstract class Api {
  abstract login(email: string, password: string): Promise<Session>;
  abstract lands(): Promise<Land[]>;
  abstract overview(): Promise<Overview>;
  abstract readings(landId: number, hours: number): Promise<Reading[]>;
  abstract advisors(): Promise<User[]>;
  abstract saveLand(input: LandInput, id?: number): Promise<Land>;
  abstract removeLand(id: number): Promise<void>;
  abstract assignAdvisor(id: number, advisorId: number | null): Promise<Land>;
}
