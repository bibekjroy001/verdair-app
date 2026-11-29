/**
 * A number, or a numeric string that is not blank. Anything else becomes NaN.
 * We cannot just use Number(): Number(null) is 0, which would silently put the user at coordinates (0, 0).
 */
export const toCoord = (value: unknown): number => {
  if (typeof value === 'number') return value;
  return typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
};

const MAX_LATITUDE = 90;
const MAX_LONGITUDE = 180;

export const validCoords = (lat: number, lon: number): boolean =>
  Math.abs(lat) <= MAX_LATITUDE && Math.abs(lon) <= MAX_LONGITUDE;

/** Both coordinates as numbers, or null if either one is missing, not a number or out of range. */
export function readCoords(lat: unknown, lon: unknown): { lat: number; lon: number } | null {
  const point = { lat: toCoord(lat), lon: toCoord(lon) };
  return validCoords(point.lat, point.lon) ? point : null;
}

/** Rounding to two decimals means multiplying by 100 first. */
const TWO_DECIMALS_FACTOR = 100;

/** Rounds to two decimals (about 1 km), so a saved report or a cache key does not show exactly where someone lives. */
export const roundCoord = (value: number): number => Math.round(value * TWO_DECIMALS_FACTOR) / TWO_DECIMALS_FACTOR;

export const MAX_AUDIO_CHARS = 400_000;

const AUDIO_TYPES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'audio/mpeg',
  'audio/x-m4a',
  'audio/aac',
]);

/** Only the audio types the speech model accepts. Anything else is refused, not passed on. */
export const audioType = (raw: unknown): string | null => {
  const type = String(raw ?? 'audio/webm')
    .split(';')[0]
    .trim()
    .toLowerCase();
  return AUDIO_TYPES.has(type) ? type : null;
};

export const isBase64 = (text: string): boolean => /^[A-Za-z0-9+/]+={0,2}$/.test(text);
