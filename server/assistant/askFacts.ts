import { fetchTelemetry } from '../weather/telemetry.ts';
import type { AskFacts } from './ask.ts';

const MAX_PLACE_CHARS = 80;

/** Place names go into the AI prompt, so we keep only letters, digits and basic punctuation. */
const safePlaceName = (name: unknown): string =>
  String(name ?? 'this place')
    .replace(/[^\p{L}\p{N} ,.'()-]/gu, '')
    .slice(0, MAX_PLACE_CHARS) || 'this place';

/** The numbers the assistant is allowed to quote, taken from live conditions for the place. */
export async function buildAskFacts(name: unknown, lat: number, lon: number): Promise<AskFacts> {
  const telemetry = await fetchTelemetry(lat, lon, false);
  const { atmosphere, recommendations } = telemetry;
  return {
    place: safePlaceName(name),
    aqi: telemetry.cpcbAqi,
    pm25: atmosphere.pm25,
    pm10: atmosphere.pm10,
    temp: atmosphere.temp,
    feelsLike: atmosphere.feelsLike,
    humidity: atmosphere.humidity,
    windSpeed: atmosphere.windSpeed,
    localHour: atmosphere.localHour,
    precip: atmosphere.precip,
    condition: atmosphere.condition,
    fog: telemetry.fog?.label ?? 'none expected in the next 24 hours',
    month: new Date().toLocaleString('en', { month: 'long', timeZone: 'UTC' }),
    bestTime: recommendations.routine.safeWindowLabel,
    worstTime: recommendations.routine.worstWindowLabel,
  };
}
