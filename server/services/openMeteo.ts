import { z } from 'zod';
import { describeWeather } from '../../shared/air/weatherCode.ts';

const FETCH_TIMEOUT_MS = 4000;
const HOURS_PER_DAY = 24;
const MS_PER_SECOND = 1000;
const DATE_CHARS = 10; // "2026-11-29"

export class UpstreamError extends Error {}

const CurrentSchema = z.record(z.string(), z.union([z.number(), z.string(), z.null()])).optional();
const HoursSchema = z.array(z.number().nullable()).optional();

// Only the fields fetchReadings reads. A missing or malformed one becomes an UpstreamError.
const AirSchema = z.object({ current: CurrentSchema });
const WeatherSchema = z.object({
  current: CurrentSchema,
  hourly: z
    .object({
      time: z.array(z.string()).optional(),
      boundary_layer_height: HoursSchema,
      apparent_temperature: HoursSchema,
      visibility: HoursSchema,
      weather_code: HoursSchema,
    })
    .optional(),
  utc_offset_seconds: z.number().optional(),
});

type Current = z.infer<typeof CurrentSchema>;
type Hours = (number | null)[];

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

/** Reads one required number from the "current" block. A missing or non-numeric value is an upstream failure. */
const requireNumber = (current: Current, key: string): number => {
  const value = current?.[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new UpstreamError(`Open-Meteo returned no ${key}`);
  return value;
};

async function getJson<S extends z.ZodType>(url: string, schema: S): Promise<z.infer<S>> {
  const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) throw new UpstreamError(`Open-Meteo ${res.status}`);
  const parsed = schema.safeParse(await res.json());
  if (!parsed.success) throw new UpstreamError('Open-Meteo returned malformed data');
  return parsed.data;
}

const AIR_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const AIR_FIELDS = 'pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,dust';
const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast';
const WEATHER_FIELDS =
  'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,precipitation,weather_code,visibility';
const HOURLY_FIELDS = 'boundary_layer_height,apparent_temperature,visibility,weather_code';

/**
 * The place's own clock hour. `current.time` is already local ("2026-11-29T23:45"), so zones like India, Nepal and
 * Adelaide (half-hour and 45-minute offsets) need no offset maths. Only if that text is missing do we add the offset to the UTC time.
 */
function localHourAt(localTime: string, utcOffsetSeconds = 0): number {
  const stamped = /T(\d{2}):/.exec(localTime);
  if (stamped) return Number(stamped[1]);
  return new Date(Date.now() + utcOffsetSeconds * MS_PER_SECOND).getUTCHours();
}

/** The hourly lists can start on an earlier date than "current", so index 0 is not always today's midnight. */
function todayStart(localTime: string, hourlyTimes: string[] = []): number {
  return Math.max(hourlyTimes.indexOf(`${localTime.slice(0, DATE_CHARS)}T00:00`), 0);
}

function parseAir(air: z.infer<typeof AirSchema>) {
  return {
    pm25: requireNumber(air.current, 'pm2_5'),
    pm10: requireNumber(air.current, 'pm10'),
    no2: requireNumber(air.current, 'nitrogen_dioxide'),
    // The API reports carbon monoxide in micrograms per cubic metre. We show milligrams.
    coMg: Number((requireNumber(air.current, 'carbon_monoxide') / 1000).toFixed(2)),
    dust: Number(air.current?.dust ?? 0),
  };
}

function parseCurrentWeather(weather: z.infer<typeof WeatherSchema>) {
  const { current } = weather;
  const temp = requireNumber(current, 'temperature_2m');
  const observedAt = String(current?.time ?? '');
  return {
    temp,
    feelsLike: Number(current?.apparent_temperature ?? temp),
    humidity: requireNumber(current, 'relative_humidity_2m'),
    windSpeed: requireNumber(current, 'wind_speed_10m'),
    precip: requireNumber(current, 'precipitation'),
    weather: describeWeather(Number(current?.weather_code)),
    visibilityM: current?.visibility == null ? null : Number(current.visibility),
    observedAt,
    localHour: localHourAt(observedAt, weather.utc_offset_seconds),
  };
}

/**
 * Index = hour of the place's local day. Visibility and weather codes also keep the next day,
 * so the page can show a 24-hour fog outlook.
 */
function parseHourly(weather: z.infer<typeof WeatherSchema>, observedAt: string) {
  const hourly = weather.hourly;
  const from = todayStart(observedAt, hourly?.time);
  return {
    mixingHeights: (hourly?.boundary_layer_height ?? []).slice(from, from + HOURS_PER_DAY),
    hourlyFeelsLike: (hourly?.apparent_temperature ?? []).slice(from, from + HOURS_PER_DAY),
    hourlyVisibility: (hourly?.visibility ?? []).slice(from),
    hourlyWeatherCode: (hourly?.weather_code ?? []).slice(from),
  };
}

function parseWeather(weather: z.infer<typeof WeatherSchema>) {
  const now = parseCurrentWeather(weather);
  return { ...now, ...parseHourly(weather, now.observedAt) };
}

/** Current air and weather for a point, from Open-Meteo. Throws UpstreamError rather than inventing readings. */
export async function fetchReadings(lat: number, lon: number): Promise<Readings> {
  const [air, weather] = await Promise.all([
    getJson(`${AIR_URL}?latitude=${lat}&longitude=${lon}&current=${AIR_FIELDS}&timezone=auto`, AirSchema),
    getJson(
      `${WEATHER_URL}?latitude=${lat}&longitude=${lon}&current=${WEATHER_FIELDS}&hourly=${HOURLY_FIELDS}&forecast_days=2&timezone=auto`,
      WeatherSchema,
    ),
  ]);
  return { ...parseAir(air), ...parseWeather(weather) };
}
