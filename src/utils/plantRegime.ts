import type { PlantStatePayload } from '../types.ts';
import { isExtremeHeat } from './heat.ts';
import type { WeatherKind } from './weatherCode.ts';

export const REGIME = {
  SMOG: 0,
  CLEAR: 1,
  FOG: 2,
  HAZE: 3,
  DUST: 4,
  RAIN: 5,
  FROST: 6,
  HEAT: 7,
} as const;

export interface RegimeInput {
  aqi: number;
  pm25: number;
  temp: number;
  feelsLike: number;
  precip: number;
  dust: number;
  visibilityM: number | null;
  kind: WeatherKind;
  isTrap: boolean;
  localHour: number;
}

const FROST_C = 1;
const DUST_UGM3 = 120;
const FOG_VISIBILITY_M = 1000;
const SEVERE_AQI = 250;

/** Picks the plant scene from what is actually happening outside. First matching rule wins. */
export function chooseRegime(i: RegimeInput): number {
  if (i.kind === 'snow' || i.temp <= FROST_C) return REGIME.FROST;
  if (i.dust >= DUST_UGM3) return REGIME.DUST;
  if (i.kind === 'rain' || i.kind === 'storm' || i.precip >= 0.1) return REGIME.RAIN;
  if (i.aqi > SEVERE_AQI || (i.isTrap && i.aqi > 180)) return REGIME.SMOG;
  if (i.kind === 'fog' || (i.visibilityM != null && i.visibilityM < FOG_VISIBILITY_M)) return REGIME.FOG;
  if (isExtremeHeat(i.temp, i.feelsLike)) return REGIME.HEAT;
  if (i.aqi > 150 || i.pm25 > 90 || i.isTrap) return REGIME.HAZE;
  return REGIME.CLEAR;
}

const POLLUTED_AQI = 100;

export function plantStateFor(regime: number, i: Pick<RegimeInput, 'aqi' | 'localHour'>): PlantStatePayload {
  const night = i.localHour >= 20 || i.localHour < 6;
  const polluted = i.aqi > POLLUTED_AQI;
  switch (regime) {
    case REGIME.FROST:
      return { droop: 0.25, turgor: 65, sootOpacity: 0.1, wetness: 0.05, frost: 0.85, leafColor: '#2d6a4f', windSpeed: 8, regimeName: 'Freezing Frost', regimeIndex: regime, sentence: night ? 'Freezing night air is settling over the city.' : 'Freezing air has frosted my leaves.', actionPill: 'Keep rooms warm', moodColor: '#38bdf8' };
    case REGIME.DUST:
      return { droop: 0.55, turgor: 50, sootOpacity: 0.5, wetness: 0, frost: 0, leafColor: '#8a7a45', windSpeed: 12, regimeName: 'Dust Storm', regimeIndex: regime, sentence: 'Dust is blowing through the air and settling on my leaves.', actionPill: 'Keep windows shut', moodColor: '#d97706' };
    case REGIME.RAIN:
      return { droop: -0.15, turgor: 98, sootOpacity: 0, wetness: 0.95, frost: 0, leafColor: '#1e6b37', windSpeed: 14, regimeName: 'Fresh Rain', regimeIndex: regime, sentence: polluted ? 'Rain is falling, but the air is still polluted.' : 'Rain is washing the dust out of the air. It feels crisp.', actionPill: polluted ? 'Keep windows shut' : 'Enjoy fresh air', moodColor: '#60a5fa' };
    case REGIME.SMOG:
      return { droop: 0.75, turgor: 35, sootOpacity: 0.72, wetness: 0, frost: 0, leafColor: '#8a6828', windSpeed: 4, regimeName: 'Morning Smog', regimeIndex: regime, sentence: 'Smoke and dust are stuck close to the ground. My leaves feel heavy and sooty.', actionPill: 'Keep windows sealed', moodColor: '#ef4444' };
    case REGIME.FOG:
      return { droop: 0.05, turgor: 80, sootOpacity: 0, wetness: 0.35, frost: 0, leafColor: '#3f7a55', windSpeed: 3, regimeName: 'Heavy Fog', regimeIndex: regime, sentence: polluted ? 'Fog is hanging low and the air is polluted too.' : 'Thick fog is resting on my leaves. It is hard to see far.', actionPill: polluted ? 'Keep windows shut' : 'Take it slow', moodColor: '#94a3b8' };
    case REGIME.HEAT:
      return { droop: 0.5, turgor: 45, sootOpacity: 0, wetness: 0, frost: 0, leafColor: '#9a8a2d', windSpeed: 6, regimeName: 'Summer Heat', regimeIndex: regime, sentence: 'The heat is wearing me out. My leaves are drooping.', actionPill: 'Stay cool and hydrated', moodColor: '#f97316' };
    case REGIME.HAZE:
      return { droop: 0.45, turgor: 55, sootOpacity: 0.45, wetness: 0, frost: 0, leafColor: '#7a8532', windSpeed: 6, regimeName: 'Smoky Haze', regimeIndex: regime, sentence: 'A haze of fine dust is hanging in the air today.', actionPill: 'Run air purifier', moodColor: '#f59e0b' };
    default:
      return { droop: -0.18, turgor: 96, sootOpacity: 0, wetness: 0, frost: 0, leafColor: '#2ca854', windSpeed: 12, regimeName: 'Clear Breeze', regimeIndex: REGIME.CLEAR, sentence: night ? 'The night air is clean and calm.' : 'Warm sunshine and clean air. My leaves feel great.', actionPill: 'Open a window', moodColor: '#22c55e' };
  }
}
