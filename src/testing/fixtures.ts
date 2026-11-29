import { buildDisplay } from '../../server/weather/display.ts';
import type { LivePayload, Place } from '../../shared/types.ts';

export const DELHI: Place = { name: 'New Delhi', lat: 28.61, lon: 77.21 };
export const PUNE: Place = { name: 'Pune', lat: 18.52, lon: 73.86 };

const HOURS_PER_DAY = 24;

/** The air mixes higher in the afternoon and stays low at dawn, as it does on a real day. */
function mixingHeightAt(hour: number): number {
  if (hour >= 9 && hour <= 17) return 1600;
  if (hour >= 5 && hour <= 8) return 200;
  return 800;
}

const MIXING_HEIGHTS = Array.from({ length: HOURS_PER_DAY }, (_, hour) => mixingHeightAt(hour));

/** A live payload as the server sends it: `display` is built by the real server code from the other fields. */
export function livePayload(overrides: Partial<LivePayload> = {}): LivePayload {
  const base = {
    cpcbAqi: 120,
    atmosphere: {
      pm25: 60,
      pm10: 90,
      no2: 30,
      temp: 24,
      humidity: 55,
      windSpeed: 7,
      localHour: 10,
      condition: 'Hazy sun',
      observedAt: '2026-11-28T10:00',
    },
    mixingHeights: MIXING_HEIGHTS,
    fog: null,
    plantState: {
      droop: 0.2,
      turgor: 0.8,
      sootOpacity: 0.1,
      wetness: 0,
      frost: 0,
      leafColor: '#4a8',
      windSpeed: 7,
      regimeName: 'Haze',
      regimeIndex: 3,
      sentence: 'My leaves feel a bit dusty.',
      actionPill: 'Limit time outside',
    },
    recommendations: {
      routine: {
        headline: 'Go out later today',
        safeWindowLabel: '9 AM - 6 PM',
        worstWindowLabel: '5 AM - 9 AM',
        walkAdvice: 'Walk after nine.',
      },
      indoorHacks: {
        airChangesPerHour: 5,
        clearanceMinutes: 20,
        dampMopping: 'Damp-mop floors daily.',
        exhaustTiming: 'Run exhaust fans at noon.',
      },
      impactLedger: { pm25SparedUg: 300, cigarettesAvoided: 2, explanation: 'Estimate.' },
    },
    ...overrides,
  };
  return { ...base, display: overrides.display ?? buildDisplay(base, DELHI.lat, DELHI.lon) };
}

export const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Lets every pending promise callback run, without waiting on a timer. */
export const flushPromises = async (rounds = 3) => {
  for (let round = 0; round < rounds; round++) await new Promise<void>((resolve) => setTimeout(resolve, 0));
};

/** A promise that the test resolves by hand, to control exactly when something finishes. */
export function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => (resolve = resolvePromise));
  return { promise, resolve };
}
