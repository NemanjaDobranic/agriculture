import { Land, Reading, User } from './models';

/** Data for the static demo build, mirroring the seed in api/db.py. */
export const DEMO_PASSWORD = 'demo1234';

export const USERS: User[] = [
  { id: 1, name: 'Sam Rivera', email: 'sam.rivera@example.com', role: 'producer' },
  { id: 2, name: 'Jordan Lee', email: 'jordan.lee@example.com', role: 'producer' },
  { id: 3, name: 'Taylor Kim', email: 'taylor.kim@example.com', role: 'advisor' },
  { id: 4, name: 'Casey Novak', email: 'casey.novak@example.com', role: 'advisor' },
  { id: 5, name: 'Alex Morgan', email: 'alex.morgan@example.com', role: 'admin' },
];

/** A plot as stored, before names and the latest reading are joined in. */
export type LandRecord = Omit<Land, 'ownerName' | 'advisorName' | 'latest'>;

export const LANDS: LandRecord[] = [
  { id: 1, name: 'North Field', ownerId: 1, advisorId: 3, municipality: 'Trebinje', place: 'Mosko', type: 'open', crop: 'wheat', areaM2: 18000, expectedYield: 9500, realizedYield: 10200, lat: 42.78, lng: 18.43 },
  { id: 2, name: 'Greenhouse A', ownerId: 1, advisorId: 3, municipality: 'Trebinje', place: 'Lastva', type: 'protected', crop: 'potato', areaM2: 1200, expectedYield: 4200, realizedYield: 4650, lat: 42.71, lng: 18.47 },
  { id: 3, name: 'River Plot', ownerId: 1, advisorId: 4, municipality: 'Bileća', place: 'Plana', type: 'open', crop: 'maize', areaM2: 15000, expectedYield: 12000, realizedYield: 10900, lat: 42.87, lng: 18.43 },
  { id: 4, name: 'Hill Terrace', ownerId: 1, advisorId: null, municipality: 'Foča', place: 'Brod', type: 'open', crop: 'hay', areaM2: 6000, expectedYield: 2600, realizedYield: 2480, lat: 43.5, lng: 18.77 },
  { id: 5, name: 'East Meadow', ownerId: 2, advisorId: 4, municipality: 'Banja Luka', place: 'Zalužani', type: 'open', crop: 'barley', areaM2: 8000, expectedYield: 3900, realizedYield: 4100, lat: 44.82, lng: 17.21 },
  { id: 6, name: 'Greenhouse B', ownerId: 2, advisorId: 3, municipality: 'Bijeljina', place: 'Dvorovi', type: 'protected', crop: 'peas', areaM2: 900, expectedYield: 1500, realizedYield: 1710, lat: 44.8, lng: 19.25 },
  { id: 7, name: 'Sunflower Strip', ownerId: 2, advisorId: null, municipality: 'Gradiška', place: 'Nova Topola', type: 'open', crop: 'sunflower', areaM2: 12000, expectedYield: 3300, realizedYield: 2950, lat: 45.05, lng: 17.3 },
  { id: 8, name: 'Valley Parcel', ownerId: 2, advisorId: 4, municipality: 'Doboj', place: 'Kostajnica', type: 'open', crop: 'tobacco', areaM2: 5000, expectedYield: 1100, realizedYield: 1180, lat: 44.76, lng: 18.13 },
  { id: 9, name: 'South Orchard Edge', ownerId: 2, advisorId: null, municipality: 'Derventa', place: 'Lug', type: 'open', crop: 'maize', areaM2: 9500, expectedYield: 7600, realizedYield: 7900, lat: 44.98, lng: 17.91 },
];

const HOUR = 3_600_000;

/** Small seeded PRNG so every land gets the same series on every load. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

/**
 * Hourly sensor readings for one land, ending at `end`.
 * Simulated: a daily temperature cycle, slow weather drift, rain events that
 * refill soil moisture, and daylight that follows the hour of day.
 */
export function generateReadings(land: Pick<Land, 'id' | 'type'>, days = 30, end = Date.now()): Reading[] {
  const rand = mulberry32(land.id * 7919);
  const greenhouse = land.type === 'protected';
  const base = 13 + (land.id % 4) + (greenhouse ? 5 : 0);
  const lastHour = Math.floor(end / HOUR) * HOUR;
  const total = days * 24;
  const out: Reading[] = [];

  let drift = 0;
  let moisture = 48 + rand() * 20;
  let rainLeft = 0;
  let cloud = 0.85;

  for (let i = total - 1; i >= 0; i--) {
    const t = lastHour - i * HOUR;
    const hour = new Date(t).getHours();

    if (hour === 0) {
      drift = clamp(drift + (rand() - 0.5) * 3, -5, 5);
      cloud = clamp(0.55 + rand() * 0.45, 0.5, 1);
      if (rand() < 0.22) rainLeft = 3 + Math.floor(rand() * 5);
    }

    const daily = Math.sin(((hour - 9) / 24) * 2 * Math.PI);
    const airTemp = base + drift + 7.5 * daily * (greenhouse ? 0.6 : 1) + (rand() - 0.5) * 1.2;
    const soilTemp = base + 1 + drift * 0.6 + 3.2 * Math.sin(((hour - 12) / 24) * 2 * Math.PI) + (rand() - 0.5) * 0.4;

    const raining = rainLeft > 0;
    if (raining) {
      rainLeft--;
      moisture += greenhouse ? 1.5 : 4.5;
    } else {
      moisture -= greenhouse ? 0.08 : 0.16 + Math.max(0, daily) * 0.12;
    }
    // Greenhouses are irrigated: top up when the soil gets dry.
    if (greenhouse && moisture < 52) moisture += 14;
    moisture = clamp(moisture, 14, 92);

    const airHumidity = clamp((greenhouse ? 74 : 66) - 2.3 * (airTemp - base) + (raining ? 14 : 0) + (rand() - 0.5) * 5, 22, 100);
    const wind = greenhouse ? rand() * 0.4 : Math.abs(2.6 + 2.2 * Math.sin(i / 17) + (rand() - 0.5) * 2.4 + (raining ? 2 : 0));
    const sun = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
    const light = sun * 8600 * (raining ? 0.35 : cloud) * (greenhouse ? 0.8 : 1);

    out.push({
      t,
      airTemp: round1(airTemp),
      soilTemp: round1(soilTemp),
      airHumidity: round1(airHumidity),
      soilMoisture: round1(moisture),
      wind: round1(wind),
      light: Math.round(light),
    });
  }
  return out;
}
