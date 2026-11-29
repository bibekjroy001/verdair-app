/**
 * Air quality cut-offs used by advice, plant scenes and safety rules.
 * They live in one file so two parts of the app can never disagree about what "poor" means.
 * Every value is an upper limit: "above AQI.POOR" means worse than poor.
 */
export const AQI = {
  GOOD: 50,
  FINE: 100,
  POOR: 150,
  UNHEALTHY: 200,
  /** Smog scene: the air is heavy enough that the plant shows soot and drooping. */
  SMOG_SCENE: 250,
  VERY_UNHEALTHY: 300,
  HAZARDOUS: 400,
  /** A lower smog cut-off for mornings, when the air is trapped near the ground. */
  TRAPPED_SMOG: 180,
} as const;

/** Fine dust (µg/m³) that already makes a hazy day, even when the AQI is below AQI.POOR. */
export const PM25_HAZE_UGM3 = 90;

/** Below this visibility (metres) the day counts as foggy. */
export const FOG_VISIBILITY_M = 1000;

const NIGHT_FROM_HOUR = 20;
const NIGHT_UNTIL_HOUR = 6;

/** Local night is 8 pm to 6 am. */
export const isNightHour = (hour: number): boolean => hour >= NIGHT_FROM_HOUR || hour < NIGHT_UNTIL_HOUR;

/** At or below this temperature (°C) nobody should be told to open a window or go for a walk. */
export const COLD_OUTSIDE_C = 5;
/** At or above this temperature (°C) windows stay shut in the afternoon. The AI prompt says the same. */
const HOT_OUTSIDE_C = 30;

/** True when it is mild enough to open a window. An unknown temperature does not block it. */
export const isWindowWeather = (temp?: number): boolean =>
  temp === undefined || (temp > COLD_OUTSIDE_C && temp < HOT_OUTSIDE_C);
