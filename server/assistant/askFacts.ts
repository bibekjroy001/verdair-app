import { fetchTelemetry } from '../weather/telemetry.ts';
import type { AskFacts } from './ask.ts';
import { cleanText } from './answerText.ts';

const MAX_PLACE_CHARS = 80;

/** Place names go into the AI prompt, so they get the same injection scan as the question itself. */
function safePlaceName(name: unknown): string {
  const plain = String(name ?? '')
    .replace(/[^\p{L}\p{N} ,.'()-]/gu, '')
    .slice(0, MAX_PLACE_CHARS);
  return cleanText(plain, MAX_PLACE_CHARS) || 'this place';
}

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
