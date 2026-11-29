import { HOURS_PER_DAY, formatHour } from './clock.ts';
import { FOG_VISIBILITY_M } from '../air/thresholds.ts';

export type FogLevel = 'very dense' | 'dense' | 'moderate' | 'shallow';

export interface FogOutlook {
  level: FogLevel;
  minVisibilityM: number;
  isActiveNow: boolean;
  span: string;
  label: string;
}

/** Weather codes (WMO, the numbers Open-Meteo uses) for fog and for fog that leaves frost. */
const FOG_CODES = [45, 48];
/** Visibility limits in metres from the Indian Meteorological Department (IMD). */
const VERY_DENSE_BELOW_M = 50;
const DENSE_BELOW_M = 200;
const MODERATE_BELOW_M = 500;

const capitalise = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export function getFogLevel(visibilityM: number): FogLevel {
  if (visibilityM < VERY_DENSE_BELOW_M) return 'very dense';
  if (visibilityM < DENSE_BELOW_M) return 'dense';
  return visibilityM < MODERATE_BELOW_M ? 'moderate' : 'shallow';
}

const isFogHour = (visibilityM: number | null, weatherCode: number | null): boolean =>
  (visibilityM != null && visibilityM < FOG_VISIBILITY_M) || (weatherCode != null && FOG_CODES.includes(weatherCode));

/** Fog right now: the hourly outlook says so, or the live visibility is already below the fog limit. */
export const isFoggyNow = (fog: FogOutlook | null, visibilityM: number | null): boolean =>
  (fog?.isActiveNow ?? false) || (visibilityM != null && visibilityM < FOG_VISIBILITY_M);

/** Says which day an hour index falls on. Index 0 is midnight at the start of today. */
function describeDay(hourIndex: number): string {
  if (hourIndex >= 2 * HOURS_PER_DAY) return 'in two days';
  if (hourIndex >= HOURS_PER_DAY) return 'tomorrow';
  return 'today';
}

/** Last hour of the fog spell that starts at `startHour`, and its lowest visibility. */
function measureSpell(
  visibility: (number | null)[],
  codes: (number | null)[],
  startHour: number,
  endHour: number,
): { lastHour: number; lowestVisibilityM: number } {
  let lastHour = startHour;
  let lowestVisibilityM = Number.POSITIVE_INFINITY;
  for (let hour = startHour; hour < endHour && isFogHour(visibility[hour], codes[hour]); hour++) {
    lastHour = hour;
    const visibilityM = visibility[hour];
    if (visibilityM != null) lowestVisibilityM = Math.min(lowestVisibilityM, visibilityM);
  }
  // A fog weather code with no visibility reading still means visibility is below the fog limit.
  const hasReading = Number.isFinite(lowestVisibilityM);
  return { lastHour, lowestVisibilityM: hasReading ? lowestVisibilityM : FOG_VISIBILITY_M - 1 };
}

interface FogSpell {
  level: FogLevel;
  isActiveNow: boolean;
  startHour: number;
  lastHour: number;
  lowestVisibilityM: number;
}

function describeFog({ level, isActiveNow, startHour, lastHour, lowestVisibilityM }: FogSpell) {
  const endLabel = formatHour((lastHour + 1) % HOURS_PER_DAY);
  const span = `${formatHour(startHour % HOURS_PER_DAY)} - ${endLabel}`;
  const metres = Math.round(lowestVisibilityM);
  const fogName = `${capitalise(level)} fog`;
  const label = isActiveNow
    ? `${fogName} right now until about ${endLabel}. Visibility drops to about ${metres} m.`
    : `${fogName} expected ${describeDay(startHour)} from ${span}. Visibility may drop to about ${metres} m.`;
  return { span, label };
}

/**
 * Reads the hourly visibility and weather codes from Open-Meteo and describes the first fog spell in the next 24 hours.
 * The arrays start at midnight of the local day, so `localHour` is also the index of "now".
 */
export function fogOutlook(
  visibility: (number | null)[],
  codes: (number | null)[],
  localHour: number,
): FogOutlook | null {
  const endHour = Math.min(visibility.length, localHour + HOURS_PER_DAY);
  let startHour = localHour;
  while (startHour < endHour && !isFogHour(visibility[startHour], codes[startHour])) startHour++;
  if (startHour >= endHour) return null;

  const { lastHour, lowestVisibilityM } = measureSpell(visibility, codes, startHour, endHour);
  const isActiveNow = startHour === localHour;
  const level = getFogLevel(lowestVisibilityM);
  return {
    level,
    minVisibilityM: Math.round(lowestVisibilityM),
    isActiveNow,
    ...describeFog({ level, isActiveNow, startHour, lastHour, lowestVisibilityM }),
  };
}
