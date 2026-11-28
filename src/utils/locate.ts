import type { Place } from '../types';

export const FALLBACK_PLACE: Place = { name: 'New Delhi', lat: 28.6139, lon: 77.209 };

const GPS_TIMEOUT_MS = 10000;
const GPS_MAX_AGE_MS = 10 * 60 * 1000;
const COORD_DECIMALS = 2;

const round = (n: number) => Number(n.toFixed(COORD_DECIMALS));

async function postResolve(body: object): Promise<{ name: string; lat: number; lon: number } | null> {
  try {
    const res = await fetch('/api/location/resolve', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const loc = res.ok ? (await res.json())?.location : null;
    return loc?.lat != null ? { name: loc.name, lat: loc.lat, lon: loc.lon } : null;
  } catch {
    return null;
  }
}

/** Approximate location from the network address. */
export async function ipPlace(): Promise<Place | null> {
  const loc = await postResolve({});
  return loc ? { ...loc, source: 'ip' } : null;
}

/** Exact location from the device's GPS, or null if it is unavailable or the person said no. Coordinates are rounded to about 1 km. */
export function gpsPlace(): Promise<Place | null> {
  if (!navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = round(pos.coords.latitude);
        const lon = round(pos.coords.longitude);
        const named = await postResolve({ mode: 'gps', latitude: lat, longitude: lon });
        resolve({ name: named?.name ?? 'Your location', lat, lon, source: 'gps' });
      },
      () => resolve(null),
      { timeout: GPS_TIMEOUT_MS, maximumAge: GPS_MAX_AGE_MS },
    );
  });
}