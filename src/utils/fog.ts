import { hour12 } from './mixingWindows.ts';

export type FogLevel = 'very dense' | 'dense' | 'moderate' | 'shallow';

export interface FogOutlook {
  level: FogLevel;
  minVisibilityM: number;
  activeNow: boolean;
  span: string;
  label: string;
}

const FOG_VISIBILITY_M = 1000;
const HOURS_AHEAD = 24;
const FOG_CODES = [45, 48];

/** Indian Meteorological Department fog classes by visibility. */
export function fogLevel(visibilityM: number): FogLevel {
  return visibilityM < 50 ? 'very dense' : visibilityM < 200 ? 'dense' : visibilityM < 500 ? 'moderate' : 'shallow';
}

const isFog = (vis: number | null, code: number | null) => (vis != null && vis < FOG_VISIBILITY_M) || (code != null && FOG_CODES.includes(code));

const dayWord = (index: number) => (index >= 48 ? 'in two days' : index >= 24 ? 'tomorrow' : 'today');

/**
 * Looks at Open-Meteo's hourly visibility and weather codes for the next 24 hours of a place's local time
 * (arrays start at today's local midnight) and describes the first fog spell, if any.
 */
export function fogOutlook(visibility: (number | null)[], codes: (number | null)[], localHour: number): FogOutlook | null {
  const end = Math.min(visibility.length, localHour + HOURS_AHEAD);
  let start = -1;
  for (let i = localHour; i < end; i++) {
    if (isFog(visibility[i], codes[i])) {
      start = i;
      break;
    }
  }
  if (start < 0) return null;

  let last = start;
  let minVis = Number.POSITIVE_INFINITY;
  for (let i = start; i < end && isFog(visibility[i], codes[i]); i++) {
    last = i;
    const v = visibility[i];
    if (v != null) minVis = Math.min(minVis, v);
  }
  if (!Number.isFinite(minVis)) minVis = FOG_VISIBILITY_M - 1;

  const activeNow = start === localHour;
  const level = fogLevel(minVis);
  const span = `${hour12(start % 24)} - ${hour12((last + 1) % 24)}`;
  const label = activeNow
    ? `${cap(level)} fog right now until about ${hour12((last + 1) % 24)}. Visibility drops to about ${Math.round(minVis)} m.`
    : `${cap(level)} fog expected ${dayWord(start)} from ${span}. Visibility may drop to about ${Math.round(minVis)} m.`;
  return { level, minVisibilityM: Math.round(minVis), activeNow, span, label };
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);