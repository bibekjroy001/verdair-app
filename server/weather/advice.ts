import { AQI } from '../../shared/air/thresholds.ts';
import { inSentence } from '../../shared/day/clock.ts';
import { buildHeatDay } from '../../shared/day/heat.ts';
import type { Recommendations } from '../../shared/types.ts';

export type Routine = Recommendations['routine'];

/** The advice shown instead of the air-quality advice when the heat is the bigger danger. */
export function heatRoutine(feelsLike: number, heatDay: ReturnType<typeof buildHeatDay>): Routine {
  const avoidTime = heatDay?.worstWindow ? `between ${inSentence(heatDay.worstWindow)}` : 'in the afternoon';
  return {
    headline: `Extreme heat. It feels like ${Math.round(feelsLike)}°C.`,
    walkAdvice: `Avoid the sun ${avoidTime}. Keep curtains drawn, drink water often and rest in the shade.`,
    safeWindowLabel: heatDay?.saferWindow ?? 'Early morning or evening',
    worstWindowLabel: heatDay?.worstWindow ?? 'Afternoon',
  };
}

// These are rough rules of thumb for cleaning a home, not measurements (the README says so).
const MIN_AIR_CHANGES_PER_HOUR = 2.5;
const MAX_AIR_CHANGES_PER_HOUR = 6.5;
/** A fan-and-filter box needs about one air change per hour for every 50 AQI points. */
const AQI_PER_AIR_CHANGE = AQI.GOOD;
/** Minutes to clear a room at the reference AQI. Dirtier outdoor air takes proportionally longer. */
const CLEARANCE_MINUTES_AT_REFERENCE = 26;
const CLEARANCE_REFERENCE_AQI = AQI.POOR;
/** Air cleaner than this AQI does not make the estimate any shorter. */
const CLEARANCE_MIN_AQI = 80;
/** A longer wait is better told as "hours", and this rule of thumb is not meant for an AQI far above 400. */
const CLEARANCE_MAX_MINUTES = 120;

/** About how many minutes a room takes to clear its air, for the given outdoor AQI. */
export function clearanceMinutes(aqi: number): number {
  const minutes = CLEARANCE_MINUTES_AT_REFERENCE * (Math.max(CLEARANCE_MIN_AQI, aqi) / CLEARANCE_REFERENCE_AQI);
  return Math.min(CLEARANCE_MAX_MINUTES, Math.round(minutes));
}

/** Cleaning tips for the day, and how strong a DIY fan-and-filter box needs to be. */
export function indoorHacks(aqi: number): Recommendations['indoorHacks'] {
  const airChanges = Math.min(MAX_AIR_CHANGES_PER_HOUR, Math.max(MIN_AIR_CHANGES_PER_HOUR, aqi / AQI_PER_AIR_CHANGE));
  return {
    airChangesPerHour: airChanges,
    clearanceMinutes: clearanceMinutes(aqi),
    dampMopping:
      aqi <= AQI.GOOD
        ? 'Normal cleaning; outdoor air quality is excellent.'
        : 'Wipe floors with wet microfiber; avoid dry brooms that resuspend ash.',
    exhaustTiming: 'Run kitchen fan 1 min before lighting stove to cut NO2 spike.',
  };
}

// Rough estimates for the "impact" card. The numbers below are assumptions, not measurements.
/** Air an adult breathes in a day, in m³. */
const BREATHING_M3_PER_DAY = 12;
/** The share of the day spent outdoors (about ten hours) on a day the mask is worn. */
const EXPOSURE_SHARE = 0.4;
/** A well-fitted N95 stops at least 95% of fine particles. */
const FILTER_CAPTURE_RATE = 0.95;
/** Rule of thumb from Berkeley Earth: breathing 22 µg/m³ of PM2.5 for 24 hours equals about one cigarette. */
const PM25_PER_CIGARETTE_UGM3 = 22;
/** The fine dust, in µg, that one cigarette's worth of exposure puts into the lungs: 22 µg/m³ × 12 m³. */
const UG_PER_CIGARETTE = PM25_PER_CIGARETTE_UGM3 * BREATHING_M3_PER_DAY;

/** Both numbers come from one dose: µg/m³ × m³ breathed outdoors × the share the mask stops. */
export function impactLedger(pm25: number): Recommendations['impactLedger'] {
  const sparedUg = pm25 * BREATHING_M3_PER_DAY * EXPOSURE_SHARE * FILTER_CAPTURE_RATE;
  return {
    pm25SparedUg: Math.round(sparedUg),
    cigarettesAvoided: Number((sparedUg / UG_PER_CIGARETTE).toFixed(2)),
    explanation: `Assumes ${BREATHING_M3_PER_DAY} m3 of air a day, ${Math.round(EXPOSURE_SHARE * 100)}% of the day outdoors, a mask that stops ${Math.round(FILTER_CAPTURE_RATE * 100)}% of fine dust, and 22 µg/m3 over 24 hours as one cigarette.`,
  };
}
