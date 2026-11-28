import { getRoutineAdvice } from '../src/utils/airQualityAdvice.ts';
import { buildHeatDay } from '../src/utils/heat.ts';

export type Routine = ReturnType<typeof getRoutineAdvice>;

export interface Recommendations {
  routine: Routine;
  indoorHacks: { crBoxTargetAch: number; clearanceMinutes: number; dampMopping: string; exhaustTiming: string };
  impactLedger: { pm25SparedUg: number; cigarettesAvoided: number; explanation: string };
}

export function heatRoutine(feelsLike: number, day: ReturnType<typeof buildHeatDay>): Routine {
  return {
    headline: `Extreme heat. It feels like ${Math.round(feelsLike)}\u00B0C.`,
    walkAdvice: `Avoid the sun ${day?.worstWindow ? `between ${day.worstWindow}` : 'in the afternoon'}. Keep curtains drawn, drink water often and rest in the shade.`,
    safeWindowLabel: day?.saferWindow ?? 'Early morning or evening',
    trapWindowLabel: day?.worstWindow ?? 'Afternoon',
  };
}

export function indoorHacks(aqi: number): Recommendations['indoorHacks'] {
  return {
    crBoxTargetAch: Math.max(2.5, Math.min(6.5, aqi / 50)),
    clearanceMinutes: Math.round(26 * (150 / Math.max(80, aqi))),
    dampMopping: aqi <= 50 ? 'Normal cleaning; outdoor air quality is excellent.' : 'Wipe floors with wet microfiber; avoid dry brooms that resuspend ash.',
    exhaustTiming: 'Run kitchen fan 1 min before lighting stove to cut NO2 spike.',
  };
}

export function impactLedger(pm25: number): Recommendations['impactLedger'] {
  return {
    pm25SparedUg: Math.round(pm25 * 1.8 * 0.95),
    cigarettesAvoided: Number(((pm25 / 22) * 0.4).toFixed(2)),
    explanation: 'Calculated using personal inhaled mass and Berkeley Earth clinical cigarette equivalent.',
  };
}
