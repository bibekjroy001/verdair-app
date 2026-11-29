import { inSentence } from '../day/clock.ts';
import { AQI } from '../air/thresholds.ts';

export interface RoutineAdvice {
  headline: string;
  safeWindowLabel: string;
  worstWindowLabel: string;
  walkAdvice: string;
}

export interface RoutineContext {
  aqi: number;
  isTrap?: boolean;
  isSolarWindow?: boolean;
  isNight?: boolean;
  bestWindow?: string | null;
  worstWindow?: string | null;
}

/** Shown when the air is clean all day. Other code compares against it, so it is exported. */
export const ALL_DAY_SAFE = 'All Day Safe';

const NO_CLEAN_WINDOW = 'No clean window today';
const NOTHING_TO_AVOID = 'Nothing to avoid';
/** Around midday the sun warms the ground and the air starts to mix upwards. This is the "solar lift". */
const SOLAR_LIFT_TIME = '12:45 PM';
const SOLAR_WINDOW_LABEL = `${SOLAR_LIFT_TIME} – 3:15 PM`;
const TRAP_WINDOW_LABEL = '6:00 AM – 10:30 AM';
const TRAP_HEADLINE = 'Smog is trapped near the ground';

export type AqiTone = 'good' | 'ok' | 'bad' | 'severe';

/** The air's name on the page. These are plain words, not the official CPCB band names. */
const PLAIN_LABELS: { upTo: number; label: string; tone: AqiTone }[] = [
  { upTo: AQI.GOOD, label: 'Good', tone: 'good' },
  { upTo: AQI.FINE, label: 'Fine', tone: 'good' },
  { upTo: AQI.UNHEALTHY, label: 'Moderate', tone: 'ok' },
  { upTo: AQI.VERY_UNHEALTHY, label: 'Unhealthy', tone: 'bad' },
  { upTo: AQI.HAZARDOUS, label: 'Very unhealthy', tone: 'severe' },
];

export function plainAqiLabel(aqi: number): { label: string; tone: AqiTone } {
  const band = PLAIN_LABELS.find((entry) => aqi <= entry.upTo);
  return band ? { label: band.label, tone: band.tone } : { label: 'Hazardous', tone: 'severe' };
}

/** The start of a window ("1 PM" from "1 PM - 4 PM"), written for the middle of a sentence. */
const windowStart = (window?: string | null): string | null => (window ? inSentence(window.split(' - ')[0]) : null);

/** Air bad enough to stay in. Checked from the worst band down, and the first match wins. */
const STAY_IN_BANDS = [
  { above: AQI.VERY_UNHEALTHY, action: 'stay indoors', walk: 'Avoid all outdoor activity and keep windows sealed.' },
  {
    above: AQI.UNHEALTHY,
    action: 'avoid going out',
    walk: 'Avoid outdoor exercise and keep windows sealed until it clears.',
  },
  {
    above: AQI.POOR,
    action: 'take it easy outside',
    walk: 'Limit outdoor exertion; sensitive groups should stay indoors.',
  },
];

function stayInAdvice(aqi: number, band: (typeof STAY_IN_BANDS)[number]): RoutineAdvice {
  const { label } = plainAqiLabel(aqi);
  return {
    headline: `${label} air: ${band.action}`,
    walkAdvice: `${label} air right now. ${band.walk}`,
    safeWindowLabel: NO_CLEAN_WINDOW,
    worstWindowLabel: 'Now',
  };
}

function moderateAdvice({ aqi, isTrap, isSolarWindow, bestWindow, worstWindow }: RoutineContext): RoutineAdvice {
  const { label } = plainAqiLabel(aqi);
  return {
    headline: isTrap ? TRAP_HEADLINE : `${label} air: keep outings short`,
    safeWindowLabel: bestWindow ?? (isSolarWindow ? SOLAR_WINDOW_LABEL : 'Wait for the midday solar lift'),
    worstWindowLabel: worstWindow ?? (isTrap ? TRAP_WINDOW_LABEL : NOTHING_TO_AVOID),
    walkAdvice: isTrap
      ? `Delay walks until ${windowStart(bestWindow) ?? `the ${SOLAR_LIFT_TIME} solar lift`}.`
      : `${label} air. Short outdoor activity is okay; avoid rush-hour traffic.`,
  };
}

function cleanAdvice({ isNight }: RoutineContext): RoutineAdvice {
  return {
    headline: 'Clean air today',
    safeWindowLabel: ALL_DAY_SAFE,
    worstWindowLabel: NOTHING_TO_AVOID,
    walkAdvice: isNight
      ? 'Night air is clean; a light stroll is fine.'
      : 'Air is clean and safe for all outdoor activities.',
  };
}

function satisfactoryHeadline({ isTrap, isSolarWindow }: RoutineContext): string {
  if (isTrap) return TRAP_HEADLINE;
  return isSolarWindow ? 'Good time to open windows' : 'The air is fine';
}

/** AQI 51 to 100: the air is acceptable, but the morning trap and the midday solar window still matter. */
function satisfactoryAdvice(context: RoutineContext): RoutineAdvice {
  const { isTrap, isSolarWindow, isNight, bestWindow, worstWindow } = context;
  const calmWalk = isNight
    ? 'Air is calm; light evening stroll is fine.'
    : 'Air is acceptable for normal daytime activity.';
  return {
    headline: satisfactoryHeadline(context),
    safeWindowLabel: bestWindow ?? (isSolarWindow ? SOLAR_WINDOW_LABEL : 'Today'),
    worstWindowLabel: worstWindow ?? (isTrap ? TRAP_WINDOW_LABEL : NOTHING_TO_AVOID),
    walkAdvice: isTrap ? `Delay walks until ${windowStart(bestWindow) ?? SOLAR_LIFT_TIME}.` : calmWalk,
  };
}

export function getRoutineAdvice(context: RoutineContext): RoutineAdvice {
  const { aqi } = context;
  const stayInBand = STAY_IN_BANDS.find((band) => aqi > band.above);
  if (stayInBand) return stayInAdvice(aqi, stayInBand);
  if (aqi > AQI.FINE) return moderateAdvice(context);
  if (aqi <= AQI.GOOD) return cleanAdvice(context);
  return satisfactoryAdvice(context);
}
