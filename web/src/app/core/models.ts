export type Role = 'producer' | 'advisor' | 'admin';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
}

/** A user as the administrator sees it, with the number of plots owned and advised. */
export interface AdminUser extends User {
  owned: number;
  advised: number;
}

export const ROLES: Role[] = ['producer', 'advisor', 'admin'];

export const MIN_PASSWORD_LENGTH = 8;

export interface Session {
  token: string;
  user: User;
}

export type LandType = 'open' | 'protected';

export type CropKey = 'wheat' | 'maize' | 'barley' | 'potato' | 'sunflower' | 'tobacco' | 'peas' | 'hay';

export const CROPS: CropKey[] = ['wheat', 'maize', 'barley', 'potato', 'sunflower', 'tobacco', 'peas', 'hay'];

export const MUNICIPALITIES = ['Trebinje', 'Banja Luka', 'Bijeljina', 'Doboj', 'Derventa', 'Foča', 'Bileća', 'Gradiška'];

export type Metric = 'airTemp' | 'soilTemp' | 'airHumidity' | 'soilMoisture' | 'wind' | 'light';

export const METRICS: Metric[] = ['airTemp', 'soilTemp', 'airHumidity', 'soilMoisture', 'wind', 'light'];

export const METRIC_UNIT: Record<Metric, string> = {
  airTemp: '°C',
  soilTemp: '°C',
  airHumidity: '%',
  soilMoisture: '%',
  wind: 'm/s',
  light: 'lux',
};

/** One hourly sensor sample; `t` is a Unix timestamp in milliseconds. */
export type Reading = { t: number } & Record<Metric, number>;

/** The fields a user can edit. */
export interface LandInput {
  name: string;
  municipality: string;
  place: string;
  type: LandType;
  crop: CropKey;
  /** Area in square metres. */
  areaM2: number;
  /** Yields in kilograms. */
  expectedYield: number;
  realizedYield: number;
  lat: number;
  lng: number;
}

export interface Land extends LandInput {
  id: number;
  ownerId: number;
  ownerName: string;
  advisorId: number | null;
  advisorName: string | null;
  /** Most recent sensor reading. */
  latest: Reading;
}

/** Dashboard figures, averaged across the plots the user can see. */
export interface Overview {
  trend: { t: number; airTemp: number; airHumidity: number }[];
  airTemp24: number;
  soilMoisture24: number;
}
