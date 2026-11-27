/**
 * Open-Meteo Air Quality Service
 * Keyless, open-source atmospheric API fetching real-time PM2.5, PM10, NO2, CO,
 * and temperature metrics with local caching and offline fallback.
 * Includes global city and worldwide PIN/postal code geocoding.
 */

import { calculateOverallAqi } from '../utils/cpcbAqi';
import type { ComprehensiveAqiResult } from '../utils/cpcbAqi';

export interface LocationPreset {
  id: string;
  name: string;
  country: string;
  latitude: number;
  longitude: number;
  typicalBasinTrap: string;
  admin1?: string;
  isCustom?: boolean;
}

export const PRESET_LOCATIONS: LocationPreset[] = [
  {
    id: 'delhi',
    name: 'Delhi NCR',
    country: 'India',
    latitude: 28.6139,
    longitude: 77.209,
    typicalBasinTrap: 'Indo-Gangetic Plain nocturnal radiation trap; severe winter stubble & vehicular inversion.',
  },
  {
    id: 'beijing',
    name: 'Beijing',
    country: 'China',
    latitude: 39.9042,
    longitude: 116.4074,
    typicalBasinTrap: 'Yanshan mountain basin shielding northern winds; thermal capping in autumn/winter.',
  },
  {
    id: 'lahore',
    name: 'Lahore',
    country: 'Pakistan',
    latitude: 31.5204,
    longitude: 74.3587,
    typicalBasinTrap: 'Intense anticyclonic high-pressure winter stagnation zone.',
  },
  {
    id: 'saltlakecity',
    name: 'Salt Lake City',
    country: 'United States',
    latitude: 40.7608,
    longitude: -111.891,
    typicalBasinTrap: 'Wasatch Mountain bowl valley cold-pool inversion trapping winter wood & auto smoke.',
  },
  {
    id: 'london',
    name: 'London',
    country: 'United Kingdom',
    latitude: 51.5074,
    longitude: -0.1278,
    typicalBasinTrap: 'Thames river basin thermal radiation cooling and urban street canyon diesel entrapment.',
  },
  {
    id: 'newyork',
    name: 'New York City',
    country: 'United States',
    latitude: 40.7128,
    longitude: -74.006,
    typicalBasinTrap: 'Coastal marine boundary layer capping urban transport plumes.',
  },
];

export interface AirQualityMetrics {
  locationName: string;
  country: string;
  latitude: number;
  longitude: number;
  timestamp: string;
  pm25: number; // ug/m3
  pm10: number; // ug/m3
  no2: number; // ug/m3
  co: number; // mg/m3
  temperature: number; // Celsius
  humidity: number; // %
  windSpeed: number; // km/h
  aqiResult: ComprehensiveAqiResult;
  hourlyPm25: { hour: number; pm25: number }[];
  isCached: boolean;
  isMockFallback?: boolean;
}

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

/**
 * Searches worldwide locations by city, district, town name, or postal/PIN code.
 * Integrates Open-Meteo Geocoding API + Zippopotam Postal Code API.
 */
export async function searchLocationsWorldwide(query: string): Promise<LocationPreset[]> {
  const trimmed = query.trim();
  if (!trimmed || trimmed.length < 2) return [];

  const results: LocationPreset[] = [];

  // Check if query is an Indian 6-digit PIN code or US 5-digit zip
  const isDigitsOnly = /^\d+$/.test(trimmed);

  if (isDigitsOnly && trimmed.length === 6) {
    // Indian 6-digit PIN code lookup via Zippopotam
    try {
      const pinRes = await fetch(`https://api.zippopotam.us/in/${trimmed}`, {
        signal: AbortSignal.timeout(4000),
      });
      if (pinRes.ok) {
        const pinData = await pinRes.json();
        if (pinData.places && pinData.places.length > 0) {
          const place = pinData.places[0];
          results.push({
            id: `pin_in_${trimmed}`,
            name: `${place['place name']} (PIN ${trimmed})`,
            country: 'India',
            admin1: place.state,
            latitude: Number(parseFloat(place.latitude).toFixed(4)),
            longitude: Number(parseFloat(place.longitude).toFixed(4)),
            typicalBasinTrap: `Postal zone ${trimmed} (${place.state}) regional airshed telemetry.`,
            isCustom: true,
          });
          return results;
        }
      }
    } catch {
      // fallback to standard geocoding
    }
  } else if (isDigitsOnly && trimmed.length === 5) {
    // US 5-digit zip code lookup
    try {
      const zipRes = await fetch(`https://api.zippopotam.us/us/${trimmed}`, {
        signal: AbortSignal.timeout(4000),
      });
      if (zipRes.ok) {
        const zipData = await zipRes.json();
        if (zipData.places && zipData.places.length > 0) {
          const place = zipData.places[0];
          results.push({
            id: `zip_us_${trimmed}`,
            name: `${place['place name']}, ${place['state abbreviation']} (Zip ${trimmed})`,
            country: 'United States',
            admin1: place.state,
            latitude: Number(parseFloat(place.latitude).toFixed(4)),
            longitude: Number(parseFloat(place.longitude).toFixed(4)),
            typicalBasinTrap: `Postal zone ${trimmed} (${place.state}) local micro-airshed.`,
            isCustom: true,
          });
          return results;
        }
      }
    } catch {
      // fallback
    }
  }

  // General Open-Meteo Geocoding API for worldwide cities, towns, and regions
  try {
    const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=6&language=en&format=json`;
    const geoRes = await fetch(geoUrl, { signal: AbortSignal.timeout(5000) });
    if (geoRes.ok) {
      const geoData = await geoRes.json();
      if (geoData.results && Array.isArray(geoData.results)) {
        for (const item of geoData.results) {
          results.push({
            id: `geo_${item.id}`,
            name: item.admin1 ? `${item.name}, ${item.admin1}` : item.name,
            country: item.country || 'Global',
            admin1: item.admin1,
            latitude: Number(item.latitude.toFixed(4)),
            longitude: Number(item.longitude.toFixed(4)),
            typicalBasinTrap: `Local terrain boundary layer analysis at ${item.latitude.toFixed(2)}°N, ${item.longitude.toFixed(2)}°E.`,
            isCustom: true,
          });
        }
      }
    }
  } catch (err) {
    console.warn('Geocoding search failed:', err);
  }

  return results;
}

/**
 * Creates a location preset from user's GPS coordinates.
 */
export function createDeviceCoordsLocation(lat: number, lon: number, label = 'Current Location'): LocationPreset {
  return {
    id: `gps_${lat.toFixed(3)}_${lon.toFixed(3)}`,
    name: label,
    country: 'Device GPS',
    latitude: Number(lat.toFixed(4)),
    longitude: Number(lon.toFixed(4)),
    typicalBasinTrap: 'Hyperlocal coordinates retrieved from device sensor / GPS.',
    isCustom: true,
  };
}

export async function fetchAirQualityData(
  preset: LocationPreset,
  forceRefresh: boolean = false
): Promise<AirQualityMetrics> {
  const cacheKey = `aeroguard_aq_${preset.id}_${preset.latitude.toFixed(2)}_${preset.longitude.toFixed(2)}`;

  if (!forceRefresh) {
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Date.now() - parsed.savedAt < CACHE_TTL_MS) {
          return {
            ...parsed.data,
            isCached: true,
          };
        }
      }
    } catch {
      // LocalStorage error or SSR, continue to fetch
    }
  }

  try {
    const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${preset.latitude}&longitude=${preset.longitude}&current=pm10,pm2_5,carbon_monoxide,nitrogen_dioxide&hourly=pm2_5&forecast_days=1`;
    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${preset.latitude}&longitude=${preset.longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m`;

    const [aqRes, weatherRes] = await Promise.all([
      fetch(aqUrl, { signal: AbortSignal.timeout(6000) }),
      fetch(weatherUrl, { signal: AbortSignal.timeout(6000) }),
    ]);

    if (!aqRes.ok) {
      throw new Error(`Air Quality API error: ${aqRes.statusText}`);
    }

    const aqData = await aqRes.json();
    let temperature = 24.5;
    let humidity = 58;
    let windSpeed = 8.2;

    if (weatherRes.ok) {
      try {
        const weatherData = await weatherRes.json();
        if (weatherData.current) {
          temperature = weatherData.current.temperature_2m ?? temperature;
          humidity = weatherData.current.relative_humidity_2m ?? humidity;
          windSpeed = weatherData.current.wind_speed_10m ?? windSpeed;
        }
      } catch {
        // use defaults
      }
    }

    const current = aqData.current || {};
    const pm25 = Math.round(current.pm2_5 ?? 145);
    const pm10 = Math.round(current.pm10 ?? 260);
    const no2 = Math.round(current.nitrogen_dioxide ?? 68);
    // CO in Open-Meteo is ug/m3, convert to mg/m3
    const co = Number(((current.carbon_monoxide ?? 1800) / 1000).toFixed(1));

    const hourlyList: { hour: number; pm25: number }[] = [];
    if (aqData.hourly && Array.isArray(aqData.hourly.pm2_5)) {
      const pms = aqData.hourly.pm2_5.slice(0, 24);
      pms.forEach((val: number | null, idx: number) => {
        hourlyList.push({
          hour: idx,
          pm25: Math.round(val ?? pm25),
        });
      });
    }

    const aqiResult = calculateOverallAqi({ pm25, pm10, no2, co });

    const result: AirQualityMetrics = {
      locationName: preset.name,
      country: preset.country,
      latitude: preset.latitude,
      longitude: preset.longitude,
      timestamp: new Date().toISOString(),
      pm25,
      pm10,
      no2,
      co,
      temperature,
      humidity,
      windSpeed,
      aqiResult,
      hourlyPm25: hourlyList.length > 0 ? hourlyList : generateFallbackHourly(pm25),
      isCached: false,
    };

    // Save to local storage
    try {
      localStorage.setItem(
        cacheKey,
        JSON.stringify({
          savedAt: Date.now(),
          data: result,
        })
      );
    } catch {
      // storage quota or private mode
    }

    return result;
  } catch (err) {
    console.warn('Network air quality fetch failed, activating resilient scientific mock fallback:', err);
    return getRealisticMockFallback(preset);
  }
}

function generateFallbackHourly(basePm25: number): { hour: number; pm25: number }[] {
  return Array.from({ length: 24 }, (_, h) => {
    // Diurnal variation: Morning peak (07:00-09:00), afternoon drop (13:00-15:00), night rise (20:00-23:00)
    let modifier = 1.0;
    if (h >= 6 && h <= 9) modifier = 1.45;
    else if (h >= 13 && h <= 15) modifier = 0.58;
    else if (h >= 20 && h <= 23) modifier = 1.3;
    else if (h >= 1 && h <= 5) modifier = 1.15;
    return {
      hour: h,
      pm25: Math.round(basePm25 * modifier),
    };
  });
}

export function getRealisticMockFallback(preset: LocationPreset): AirQualityMetrics {
  const profileMap: Record<string, { pm25: number; pm10: number; no2: number; co: number; temp: number }> = {
    delhi: { pm25: 198, pm10: 310, no2: 82, co: 2.8, temp: 19 },
    beijing: { pm25: 115, pm10: 175, no2: 56, co: 1.4, temp: 12 },
    lahore: { pm25: 245, pm10: 380, no2: 95, co: 3.4, temp: 21 },
    saltlakecity: { pm25: 64, pm10: 92, no2: 38, co: 0.9, temp: 2 },
    london: { pm25: 22, pm10: 38, no2: 31, co: 0.4, temp: 11 },
    newyork: { pm25: 28, pm10: 44, no2: 35, co: 0.5, temp: 14 },
  };

  const selected = profileMap[preset.id] || { pm25: 145, pm10: 220, no2: 60, co: 1.8, temp: 20 };
  const aqiResult = calculateOverallAqi({
    pm25: selected.pm25,
    pm10: selected.pm10,
    no2: selected.no2,
    co: selected.co,
  });

  return {
    locationName: preset.name,
    country: preset.country,
    latitude: preset.latitude,
    longitude: preset.longitude,
    timestamp: new Date().toISOString(),
    pm25: selected.pm25,
    pm10: selected.pm10,
    no2: selected.no2,
    co: selected.co,
    temperature: selected.temp,
    humidity: 62,
    windSpeed: 6.5,
    aqiResult,
    hourlyPm25: generateFallbackHourly(selected.pm25),
    isCached: false,
    isMockFallback: true,
  };
}
