import { isExtremeHeat } from '../day/heat.ts';
import { AQI, FOG_VISIBILITY_M, PM25_HAZE_UGM3, isNightHour, isWindowWeather } from '../air/thresholds.ts';
import type { WeatherKind } from '../air/weatherCode.ts';
import type { PlantStatePayload } from '../types.ts';
import { LOOKS, REGIME, WORDS } from './plantLooks.ts';

export { REGIME };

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

/** At or below this temperature (°C) the plant is frosted. */
const FROST_C = 1;
/** Dust (µg/m³) at which the dust storm scene shows. */
const DUST_UGM3 = 120;
/** Rain (mm) that counts as real rain, not just a trace. */
const MEASURABLE_RAIN_MM = 0.1;

const isFrosty = ({ kind, temp }: RegimeInput): boolean => kind === 'snow' || temp <= FROST_C;
const isDusty = ({ dust }: RegimeInput): boolean => dust >= DUST_UGM3;
const isSmoggy = ({ aqi, isTrap }: RegimeInput): boolean => aqi > AQI.SMOG_SCENE || (isTrap && aqi > AQI.TRAPPED_SMOG);
const isRainy = ({ kind, precip }: RegimeInput): boolean =>
  kind === 'rain' || kind === 'storm' || precip >= MEASURABLE_RAIN_MM;
const isFoggy = ({ kind, visibilityM }: RegimeInput): boolean =>
  kind === 'fog' || (visibilityM != null && visibilityM < FOG_VISIBILITY_M);
const isHot = ({ temp, feelsLike }: RegimeInput): boolean => isExtremeHeat(temp, feelsLike);
const isHazy = ({ aqi, pm25, isTrap }: RegimeInput): boolean => aqi > AQI.POOR || pm25 > PM25_HAZE_UGM3 || isTrap;

/**
 * The scenes in the order we check them. The first match wins.
 * Smog comes before rain: rain at AQI 300 does not make the air safe, so the scene must not look fresh.
 */
const SCENE_RULES: [scene: number, matches: (input: RegimeInput) => boolean][] = [
  [REGIME.FROST, isFrosty],
  [REGIME.DUST, isDusty],
  [REGIME.SMOG, isSmoggy],
  [REGIME.RAIN, isRainy],
  [REGIME.FOG, isFoggy],
  [REGIME.HEAT, isHot],
  [REGIME.HAZE, isHazy],
];

/** Picks the plant scene from what is happening outside. */
export function chooseRegime(input: RegimeInput): number {
  const rule = SCENE_RULES.find(([, matches]) => matches(input));
  return rule ? rule[0] : REGIME.CLEAR;
}

export function plantStateFor(
  regime: number,
  conditions: Pick<RegimeInput, 'aqi' | 'localHour'> & { temp?: number },
): PlantStatePayload {
  const scene = regime in LOOKS ? regime : REGIME.CLEAR; // an unknown scene falls back to clear
  const isPolluted = conditions.aqi > AQI.FINE;
  const mood = {
    isNight: isNightHour(conditions.localHour),
    isPolluted,
    isWindowSafe: !isPolluted && isWindowWeather(conditions.temp),
  };
  return { ...LOOKS[scene], ...WORDS[scene](mood), regimeIndex: scene };
}
