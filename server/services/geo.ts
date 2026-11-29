import { isIP } from 'node:net';
import { z } from 'zod';
import { getCached, setCache } from '../platform/cache.ts';
import { readCoords, roundCoord } from '../platform/validate.ts';

export interface GeoPlace {
  id: string;
  name: string;
  country: string;
  lat: number;
  lon: number;
  timezone: string;
}

const GeoResultSchema = z.object({
  id: z.number(),
  name: z.string(),
  admin1: z.string().optional(),
  country: z.string().optional(),
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string().optional(),
  population: z.number().optional(),
  feature_code: z.string().optional(),
});
type GeoResult = z.infer<typeof GeoResultSchema>;

/** The results are checked one by one later, so a single odd entry does not hide the others. */
const GeocoderReplySchema = z.object({ results: z.array(z.unknown()).optional() });

const AddressSchema = z.object({
  city: z.string().optional(),
  town: z.string().optional(),
  village: z.string().optional(),
  municipality: z.string().optional(),
  city_district: z.string().optional(),
  suburb: z.string().optional(),
  state_district: z.string().optional(),
  county: z.string().optional(),
  state: z.string().optional(),
});
type Address = z.infer<typeof AddressSchema>;

const ReverseSchema = z.object({ address: AddressSchema.optional() });

const IpInfoSchema = z.object({
  success: z.literal(true),
  city: z.string().optional(),
  region: z.string().optional(),
  country: z.string().optional(),
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.object({ id: z.string().optional() }).optional(),
});

const PRESETS: Record<string, Omit<GeoPlace, 'id'>> = {
  delhi: { name: 'New Delhi', country: 'India', lat: 28.6139, lon: 77.209, timezone: 'Asia/Kolkata' },
  beijing: { name: 'Beijing', country: 'China', lat: 39.9042, lon: 116.4074, timezone: 'Asia/Shanghai' },
  lahore: { name: 'Lahore', country: 'Pakistan', lat: 31.5497, lon: 74.3436, timezone: 'Asia/Karachi' },
  saltlakecity: {
    name: 'Salt Lake City',
    country: 'United States',
    lat: 40.7608,
    lon: -111.891,
    timezone: 'America/Denver',
  },
  london: { name: 'London', country: 'United Kingdom', lat: 51.5074, lon: -0.1278, timezone: 'Europe/London' },
  newyork: { name: 'New York', country: 'United States', lat: 40.7128, lon: -74.006, timezone: 'America/New_York' },
  honolulu: { name: 'Honolulu', country: 'United States', lat: 21.3069, lon: -157.8583, timezone: 'Pacific/Honolulu' },
  zurich: { name: 'Zurich', country: 'Switzerland', lat: 47.3769, lon: 8.5417, timezone: 'Europe/Zurich' },
};

export const DEFAULT_PLACE: GeoPlace = { id: 'delhi', ...PRESETS.delhi };

/** The search box shows five, so the server sends no more. */
const MAX_RESULTS = 5;
/** We ask for a few more than we show, because duplicates are removed afterwards. */
const GEOCODER_RESULT_COUNT = 8;
const MIN_QUERY_CHARS = 2;
const MAX_QUERY_CHARS = 80;
const FETCH_TIMEOUT_MS = 3000;
const FALLBACK_NAME = 'Your location';
const REVERSE_TTL_MS = 24 * 60 * 60 * 1000;
/** The Nominatim service requires a user agent that names the app and tells them how to reach its owner. */
const OSM_AGENT = 'Verdair/1.0 (+https://verdair.bibek.co.in)';

/** Cities, capitals and regions (feature codes like PPLC and ADM1) rank above small places. */
const isMajorPlace = (result: GeoResult) =>
  Boolean(result.population) || /^(PPLC|PPLA\d?|ADM\d)$/.test(result.feature_code ?? '');

const fromGeocoder = (result: GeoResult): GeoPlace => ({
  id: `${result.name.toLowerCase()}-${result.id}`,
  name: result.name + (result.admin1 ? `, ${result.admin1}` : ''),
  country: result.country ?? '',
  lat: result.latitude,
  lon: result.longitude,
  timezone: result.timezone || 'UTC',
});

/** The parsed JSON, or null if the request fails, returns an error status or does not match the schema. */
async function fetchJson<S extends z.ZodType>(
  url: string,
  schema: S,
  headers?: Record<string, string>,
): Promise<z.infer<S> | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), headers });
    if (!res.ok) return null;
    const parsed = schema.safeParse(await res.json());
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

const matchPresets = (query: string): GeoPlace[] =>
  Object.entries(PRESETS)
    .filter(
      ([id, preset]) =>
        id.includes(query) || preset.name.toLowerCase().includes(query) || preset.country.toLowerCase().includes(query),
    )
    .map(([id, preset]) => ({ id, ...preset }));

/** Drops a place if an earlier one has the same rounded position, or the same name and country. */
function removeDuplicates(places: GeoPlace[]): GeoPlace[] {
  const seen = new Set<string>();
  return places.filter((place) => {
    const keys = [`${place.lat.toFixed(1)}:${place.lon.toFixed(1)}`, `${place.name}|${place.country}`.toLowerCase()];
    if (keys.some((key) => seen.has(key))) return false;
    keys.forEach((key) => seen.add(key));
    return true;
  });
}

/** Keeps the results that fit our schema and drops the rest. */
const validResults = (rawResults: unknown[]): GeoResult[] =>
  rawResults.flatMap((raw) => {
    const parsed = GeoResultSchema.safeParse(raw);
    return parsed.success ? [parsed.data] : [];
  });

/**
 * Lists our preset cities first, then major places, then minor ones.
 * Only Open-Meteo is asked, because the Nominatim rules forbid search-as-you-type.
 */
export async function searchPlaces(rawQuery: string): Promise<GeoPlace[]> {
  const query = rawQuery.trim().toLowerCase().slice(0, MAX_QUERY_CHARS);
  if (query.length < MIN_QUERY_CHARS) return [];

  const reply = await fetchJson(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=${GEOCODER_RESULT_COUNT}&language=en&format=json`,
    GeocoderReplySchema,
  );
  const found = validResults(reply?.results ?? []);
  const ranked = [
    ...matchPresets(query),
    ...found.filter(isMajorPlace).map(fromGeocoder),
    ...found.filter((result) => !isMajorPlace(result)).map(fromGeocoder),
  ];
  return removeDuplicates(ranked).slice(0, MAX_RESULTS);
}

const isName = (value: unknown): value is string => typeof value === 'string';

/** Address fields from the most local to the widest. */
const LOCAL_PLACE_KEYS = [
  'city',
  'town',
  'village',
  'municipality',
  'city_district',
  'suburb',
  'state_district',
  'county',
] as const;

/** The most local place name in the address: a city, then a town, down to a county. */
function localPlace(address: Address | undefined): string | undefined {
  const key = LOCAL_PLACE_KEYS.find((field) => address?.[field] !== undefined);
  return key && address?.[key];
}

/** "Guwahati, Assam": the local place and its state. The state is left out when it is the same word. */
function nameFromAddress(address: Address | undefined): string {
  const place = localPlace(address);
  const state = address?.state;
  if (!place) return state ?? FALLBACK_NAME;
  if (state && state !== place) return `${place}, ${state}`;
  return place;
}

/** Turns coordinates into a readable place name. The answer is kept for a day per area of about 1 km, so each spot is looked up once a day. */
async function reverseName(lat: number, lon: number): Promise<string> {
  const [roundedLat, roundedLon] = [roundCoord(lat), roundCoord(lon)];
  const cacheKey = `reverse:${roundedLat},${roundedLon}`;
  const cached = getCached(cacheKey, isName);
  if (cached) return cached;
  const reply = await fetchJson(
    `https://nominatim.openstreetmap.org/reverse?lat=${roundedLat}&lon=${roundedLon}&format=json&zoom=10&accept-language=en`,
    ReverseSchema,
    { 'User-Agent': OSM_AGENT },
  );
  if (!reply) return FALLBACK_NAME;
  const name = nameFromAddress(reply.address);
  setCache(cacheKey, name, REVERSE_TTL_MS);
  return name;
}

/** GPS coordinates when given, otherwise the caller's IP location, otherwise New Delhi. */
export async function resolvePlace(payload: Record<string, unknown>, ip: string): Promise<GeoPlace> {
  const point = readCoords(payload.latitude, payload.longitude);
  if (payload.mode === 'gps' && point) {
    return { id: 'gps', name: await reverseName(point.lat, point.lon), country: '', ...point, timezone: 'auto' };
  }
  if (!isIP(ip)) return DEFAULT_PLACE;
  const ipInfo = await fetchJson(`https://ipwho.is/${ip}`, IpInfoSchema);
  if (!ipInfo) return DEFAULT_PLACE;
  return {
    id: 'ip',
    name: [ipInfo.city, ipInfo.region || ipInfo.country].filter(Boolean).join(', ') || FALLBACK_NAME,
    country: ipInfo.country ?? '',
    lat: ipInfo.latitude,
    lon: ipInfo.longitude,
    timezone: ipInfo.timezone?.id || 'UTC',
  };
}
