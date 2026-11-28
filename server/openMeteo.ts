import { describeWeather } from '../src/utils/weatherCode.ts';

const FETCH_TIMEOUT_MS = 4000;
const HOURS_PER_DAY = 24;

export class UpstreamError extends Error {}

type Current = Record<string, number | string | null> | undefined;
type Hours = (number | null)[];

interface AirResponse {
  current?: Current;
}

interface WeatherResponse {
  current?: Current;
  hourly?: { boundary_layer_height?: Hours; apparent_temperature?: Hours; visibility?: Hours; weather_code?: Hours };
  utc_offset_seconds?: number;
}

export interface Readings {
  pm25: number;
  pm10: number;
  no2: number;
  coMg: number;
  dust: number;
  temp: number;
  feelsLike: number;
  humidity: number;
  windSpeed: number;
  precip: number;
  weather: ReturnType<typeof describeWeather>;
  visibilityM: number | null;
  observedAt: string;
  localHour: number;
  mixingHeights: Hours;
  hourlyFeelsLike: Hours;
  hourlyVisibility: Hours;
  hourlyWeatherCode: Hours;
}

const num = (cur: Current, key: string): number => {
  const v = cur?.[key];
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new UpstreamError(`Open-Meteo returned no ${key}`);
  return v;
};

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) throw new UpstreamError(`Open-Meteo ${res.status}`);
  return (await res.json()) as T;
}

/** Current air and weather for a point, from Open-Meteo. Throws UpstreamError rather than inventing readings. */
export async function fetchReadings(lat: number, lon: number): Promise<Readings> {
  const [air, wx] = await Promise.all([
    getJson<AirResponse>(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,dust&timezone=auto`),
    getJson<WeatherResponse>(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,precipitation,weather_code,visibility&hourly=boundary_layer_height,apparent_temperature,visibility,weather_code&forecast_days=2&timezone=auto`),
  ]);

  const temp = num(wx.current, 'temperature_2m');
  return {
    pm25: num(air.current, 'pm2_5'),
    pm10: num(air.current, 'pm10'),
    no2: num(air.current, 'nitrogen_dioxide'),
    coMg: Number((num(air.current, 'carbon_monoxide') / 1000).toFixed(2)),
    dust: Number(air.current?.dust ?? 0),
    temp,
    feelsLike: Number(wx.current?.apparent_temperature ?? temp),
    humidity: num(wx.current, 'relative_humidity_2m'),
    windSpeed: num(wx.current, 'wind_speed_10m'),
    precip: num(wx.current, 'precipitation'),
    weather: describeWeather(Number(wx.current?.weather_code)),
    visibilityM: wx.current?.visibility == null ? null : Number(wx.current.visibility),
    observedAt: String(wx.current?.time ?? ''),
    localHour: (new Date().getUTCHours() + Math.round((wx.utc_offset_seconds ?? 0) / 3600) + 24) % 24,
    mixingHeights: (wx.hourly?.boundary_layer_height ?? []).slice(0, HOURS_PER_DAY),
    hourlyFeelsLike: (wx.hourly?.apparent_temperature ?? []).slice(0, HOURS_PER_DAY),
    hourlyVisibility: wx.hourly?.visibility ?? [],
    hourlyWeatherCode: wx.hourly?.weather_code ?? [],
  };
}
