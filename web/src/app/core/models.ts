export type Role = 'producer' | 'advisor' | 'admin';

export interface User {
  id: string;
  name: string;
  role: Role;
}

export type LandType = 'open' | 'protected';

export type CropKey = 'wheat' | 'maize' | 'barley' | 'potato' | 'sunflower' | 'tobacco' | 'peas' | 'hay';

export const CROPS: CropKey[] = ['wheat', 'maize', 'barley', 'potato', 'sunflower', 'tobacco', 'peas', 'hay'];

export const MUNICIPALITIES = ['Trebinje', 'Banja Luka', 'Bijeljina', 'Doboj', 'Derventa', 'Foča', 'Bileća', 'Gradiška'];

export interface Land {
  id: number;
  name: string;
  ownerId: string;
  advisorId: string | null;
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
