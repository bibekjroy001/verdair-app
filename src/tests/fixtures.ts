import type { LivePayload, Place } from '../types';

export const DELHI: Place = { name: 'New Delhi', lat: 28.61, lon: 77.21 };
export const PUNE: Place = { name: 'Pune', lat: 18.52, lon: 73.86 };

const HEIGHTS = Array.from({ length: 24 }, (_, h) => (h >= 9 && h <= 17 ? 1600 : h >= 5 && h <= 8 ? 200 : 800));

export function livePayload(over: Partial<LivePayload> = {}): LivePayload {
  return {
    cpcbAqi: 120,
    atmosphere: { pm25: 60, pm10: 90, no2: 30, temp: 24, humidity: 55, windSpeed: 7, localHour: 10, condition: 'Hazy sun', observedAt: '2026-11-28T10:00' },
    mixingHeights: HEIGHTS,
    fog: null,
    plantState: { droop: 0.2, turgor: 0.8, sootOpacity: 0.1, wetness: 0, frost: 0, leafColor: '#4a8', windSpeed: 7, regimeName: 'Haze', regimeIndex: 3, sentence: 'My leaves feel a bit dusty.', actionPill: 'Limit time outside' },
    recommendations: {
      routine: { headline: 'Go out later today', safeWindowLabel: '9 AM - 6 PM', trapWindowLabel: '5 AM - 9 AM', walkAdvice: 'Walk after nine.' },
      indoorHacks: { crBoxTargetAch: 5, clearanceMinutes: 20, dampMopping: 'Damp-mop floors daily.', exhaustTiming: 'Run exhaust fans at noon.' },
      impactLedger: { pm25SparedUg: 300, cigarettesAvoided: 2 },
    },
    ...over,
  };
}

export const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

export function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}
