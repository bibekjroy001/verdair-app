export interface Place {
  id: string;
  name: string;
  country: string;
  lat: number;
  lon: number;
  timezone: string;
}

interface GeoResult {
  id: number;
  name: string;
  admin1?: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone?: string;
  population?: number;
  feature_code?: string;
}

interface OsmResult {
  place_id: number;
  name: string;
  lat: string;
  lon: string;
  address?: { state?: string; country?: string };
}

const PRESETS: Record<string, Omit<Place, 'id'>> = {
  delhi: { name: 'New Delhi', country: 'India', lat: 28.6139, lon: 77.209, timezone: 'Asia/Kolkata' },
  beijing: { name: 'Beijing', country: 'China', lat: 39.9042, lon: 116.4074, timezone: 'Asia/Shanghai' },
  lahore: { name: 'Lahore', country: 'Pakistan', lat: 31.5497, lon: 74.3436, timezone: 'Asia/Karachi' },
  saltlakecity: { name: 'Salt Lake City', country: 'United States', lat: 40.7608, lon: -111.891, timezone: 'America/Denver' },
  london: { name: 'London', country: 'United Kingdom', lat: 51.5074, lon: -0.1278, timezone: 'Europe/London' },
  newyork: { name: 'New York', country: 'United States', lat: 40.7128, lon: -74.006, timezone: 'America/New_York' },
  honolulu: { name: 'Honolulu', country: 'United States', lat: 21.3069, lon: -157.8583, timezone: 'Pacific/Honolulu' },
  zurich: { name: 'Zurich', country: 'Switzerland', lat: 47.3769, lon: 8.5417, timezone: 'Europe/Zurich' },
};

export const DEFAULT_PLACE: Place = { id: 'delhi', ...PRESETS.delhi };

const MAX_RESULTS = 6;
const OSM_AGENT = 'AeroGuard/1.0 (air quality app)';

const isMajorPlace = (r: GeoResult) => !!r.population || /^(PPLC|PPLA\d?|ADM\d)$/.test(r.feature_code ?? '');

const fromGeocoder = (r: GeoResult): Place => ({
  id: `${r.name.toLowerCase()}-${r.id}`,
  name: r.name + (r.admin1 ? `, ${r.admin1}` : ''),
  country: r.country,
  lat: r.latitude,
  lon: r.longitude,
  timezone: r.timezone || 'UTC',
});

const fromOsm = (r: OsmResult): Place => ({
  id: `osm-${r.place_id}`,
  name: r.name + (r.address?.state && r.address.state !== r.name ? `, ${r.address.state}` : ''),
  country: r.address?.country ?? '',
  lat: Number(r.lat),
  lon: Number(r.lon),
  timezone: 'UTC',
});

interface IpInfo {
  success?: boolean;
  city?: string;
  region?: string;
  country?: string;
  latitude: number;
  longitude: number;
  timezone?: { id?: string };
}

const fetchJson = <T>(url: string, headers?: Record<string, string>): Promise<T | null> =>
  fetch(url, { signal: AbortSignal.timeout(3000), headers }).then((r) => r.json() as Promise<T>).catch(() => null);

/** Presets first, then major places, then OpenStreetMap (covers states and regions), then minor places. */
export async function searchPlaces(rawQuery: string): Promise<Place[]> {
  const q = rawQuery.trim().toLowerCase();
  if (q.length < 2) return [];

  const presets = Object.entries(PRESETS)
    .filter(([id, p]) => id.includes(q) || p.name.toLowerCase().includes(q) || p.country.toLowerCase().includes(q))
    .map(([id, p]) => ({ id, ...p }));

  const name = encodeURIComponent(q);
  const [geo, osm] = await Promise.all([
    fetchJson<{ results?: GeoResult[] }>(`https://geocoding-api.open-meteo.com/v1/search?name=${name}&count=8&language=en&format=json`),
    fetchJson<OsmResult[]>(`https://nominatim.openstreetmap.org/search?q=${name}&format=json&addressdetails=1&limit=4&accept-language=en`, { 'User-Agent': OSM_AGENT }),
  ]);

  const geoResults: GeoResult[] = geo?.results ?? [];
  const ranked = [
    ...presets,
    ...geoResults.filter(isMajorPlace).map(fromGeocoder),
    ...(Array.isArray(osm) ? osm.map(fromOsm) : []),
    ...geoResults.filter((r) => !isMajorPlace(r)).map(fromGeocoder),
  ];

  const seen = new Set<string>();
  return ranked
    .filter((p) => {
      const keys = [`${p.lat.toFixed(1)}:${p.lon.toFixed(1)}`, `${p.name}|${p.country}`.toLowerCase()];
      if (keys.some((k) => seen.has(k))) return false;
      keys.forEach((k) => seen.add(k));
      return true;
    })
    .slice(0, MAX_RESULTS);
}

/** GPS coordinates when given, otherwise the caller's IP location, otherwise New Delhi. */
export async function resolvePlace(payload: Record<string, unknown>, ip: string): Promise<Place> {
  if (payload.mode === 'gps' && payload.latitude && payload.longitude) {
    return {
      id: 'gps',
      name: String(payload.name || 'Current Location'),
      country: '',
      lat: Number(payload.latitude),
      lon: Number(payload.longitude),
      timezone: 'auto',
    };
  }
  const ipData = await fetchJson<IpInfo>(`https://ipwho.is/${ip}`);
  if (!ipData?.success) return DEFAULT_PLACE;
  return {
    id: 'ip',
    name: `${ipData.city}, ${ipData.region || ipData.country}`,
    country: ipData.country ?? '',
    lat: ipData.latitude,
    lon: ipData.longitude,
    timezone: ipData.timezone?.id || 'UTC',
  };
}
