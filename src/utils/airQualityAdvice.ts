/**
 * Daily routine advice derived from the CPCB AQI band.
 * Pure: no I/O, no server imports. Shared by the API and the offline preset fallback.
 */

export interface RoutineAdvice {
  headline: string;
  safeWindowLabel: string;
  trapWindowLabel: string;
  walkAdvice: string;
}

export interface RoutineContext {
  aqi: number;
  isTrap?: boolean;
  isSolarWindow?: boolean;
  isNight?: boolean;
}

export function getRoutineAdvice({ aqi, isTrap = false, isSolarWindow = false, isNight = false }: RoutineContext): RoutineAdvice {
  if (aqi > 300) {
    return {
      headline: 'Severe Air Emergency — Stay Indoors',
      safeWindowLabel: 'No clean window today',
      trapWindowLabel: 'Now',
      walkAdvice: 'Hazardous air right now. Avoid all outdoor activity and keep windows sealed.',
    };
  }

  if (aqi > 200) {
    return {
      headline: 'Very Poor Air — Avoid the Outdoors',
      safeWindowLabel: 'No clean window today',
      trapWindowLabel: 'Now',
      walkAdvice: 'Very poor air. Avoid outdoor exercise and keep windows sealed until it clears.',
    };
  }

  if (aqi > 150) {
    return {
      headline: 'Poor Air — Limit Outdoor Exertion',
      safeWindowLabel: 'No clean window today',
      trapWindowLabel: 'Now',
      walkAdvice: 'Poor air. Limit outdoor exertion; sensitive groups should stay indoors.',
    };
  }

  if (aqi > 100) {
    return {
      headline: isTrap ? 'Morning Smog Trap Active' : 'Moderate Air — Short Outings Only',
      safeWindowLabel: isSolarWindow ? '12:45 PM – 3:15 PM' : 'Wait for the midday solar lift',
      trapWindowLabel: isTrap ? '6:00 AM – 10:30 AM' : 'Nothing to avoid',
      walkAdvice: isTrap
        ? 'Delay walks until the 12:45 PM solar lift.'
        : 'Moderate air. Short outdoor activity is okay; avoid rush-hour traffic.',
    };
  }

  if (aqi <= 50) {
    return {
      headline: 'Pristine Atmospheric Window',
      safeWindowLabel: 'All Day Safe',
      trapWindowLabel: 'Nothing to avoid',
      walkAdvice: isNight ? 'Night air is clean; a light stroll is fine.' : 'Air is clean and safe for all outdoor activities.',
    };
  }

  // 51–100 keeps the solar-window/trap nuance from the diurnal model.
  return {
    headline: isTrap ? 'Morning Smog Trap Active' : isSolarWindow ? 'Optimal Solar Ventilation Window' : 'Satisfactory Air',
    safeWindowLabel: isSolarWindow ? '12:45 PM – 3:15 PM' : 'Today',
    trapWindowLabel: isTrap ? '6:00 AM – 10:30 AM' : 'Nothing to avoid',
    walkAdvice: isTrap
      ? 'Delay walks until 12:45 PM solar lift.'
      : isNight
        ? 'Air is calm; light evening stroll is fine.'
        : 'Air is acceptable for normal daytime activity.',
  };
}

export type AqiTone = 'good' | 'ok' | 'bad' | 'severe';

/** Plain-language label for the CPCB AQI band, for people who have never seen the scale. */
export function plainAqiLabel(aqi: number): { label: string; tone: AqiTone } {
  if (aqi <= 50) return { label: 'Good', tone: 'good' };
  if (aqi <= 100) return { label: 'Fine', tone: 'good' };
  if (aqi <= 200) return { label: 'Moderate', tone: 'ok' };
  if (aqi <= 300) return { label: 'Unhealthy', tone: 'bad' };
  if (aqi <= 400) return { label: 'Very unhealthy', tone: 'severe' };
  return { label: 'Hazardous', tone: 'severe' };
}
