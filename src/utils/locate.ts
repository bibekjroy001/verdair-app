import type { Place } from '../../shared/types.ts';

export const FALLBACK_PLACE: Place = { name: 'New Delhi', lat: 28.6139, lon: 77.209 };

const GPS_TIMEOUT_MS = 10_000;
/** A GPS fix up to ten minutes old is fine: the city does not change that fast. */
const GPS_MAX_AGE_MS = 10 * 60 * 1000;
const COORD_DECIMALS = 2;

const roundCoordinate = (degrees: number) => Number(degrees.toFixed(COORD_DECIMALS));

async function postResolve(body: object): Promise<{ name: string; lat: number; lon: number } | null> {
  try {
    const response = await fetch('/api/location/resolve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const location = response.ok ? (await response.json())?.location : null;
    return location?.lat != null ? { name: location.name, lat: location.lat, lon: location.lon } : null;
  } catch {
    return null;
  }
}

/** Approximate location from the network address. */
export async function ipPlace(): Promise<Place | null> {
  const location = await postResolve({});
  return location ? { ...location, source: 'ip' } : null;
}

/** Exact location from the device's GPS, or null if it is unavailable or the person said no. Coordinates are rounded to about 1 km. */
export function gpsPlace(): Promise<Place | null> {
  if (!navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = roundCoordinate(position.coords.latitude);
        const lon = roundCoordinate(position.coords.longitude);
        const named = await postResolve({ mode: 'gps', latitude: lat, longitude: lon });
        resolve({ name: named?.name ?? 'Your location', lat, lon, source: 'gps' });
      },
      () => resolve(null),
      { timeout: GPS_TIMEOUT_MS, maximumAge: GPS_MAX_AGE_MS },
    );
  });
}
