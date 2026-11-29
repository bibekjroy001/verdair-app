/** Well-known smog cities offered before any search, and the place used when nothing else is known. */

export interface GeoPlace {
  id: string;
  name: string;
  country: string;
  lat: number;
  lon: number;
  timezone: string;
}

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

export const matchPresets = (query: string): GeoPlace[] =>
  Object.entries(PRESETS)
    .filter(
      ([id, preset]) =>
        id.includes(query) || preset.name.toLowerCase().includes(query) || preset.country.toLowerCase().includes(query),
    )
    .map(([id, preset]) => ({ id, ...preset }));
