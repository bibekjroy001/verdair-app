import type { RoutineAdvice } from './utils/airQualityAdvice.ts';
import type { FogOutlook } from './utils/fog.ts';

export interface Place {
  name: string;
  lat: number;
  lon: number;
  source?: 'gps' | 'ip' | 'user';
}

export interface PlantStatePayload {
  droop: number;
  turgor: number;
  sootOpacity: number;
  wetness: number;
  frost: number;
  leafColor: string;
  windSpeed: number;
  regimeName: string;
  regimeIndex?: number;
  sentence: string;
  actionPill: string;
  moodColor?: string;
}

export interface Recommendations {
  routine: RoutineAdvice;
  indoorHacks: { crBoxTargetAch: number; clearanceMinutes: number; dampMopping: string; exhaustTiming: string };
  impactLedger: { pm25SparedUg: number; cigarettesAvoided: number };
}

export interface LivePayload {
  cpcbAqi: number;
  atmosphere: { pm25: number; pm10: number; no2: number; temp: number; humidity: number; windSpeed: number; localHour: number; condition: string; observedAt?: string; feelsLike?: number };
  mixingHeights: (number | null)[];
  hourlyFeelsLike?: (number | null)[];
  fog?: FogOutlook | null;
  plantState: PlantStatePayload;
  recommendations: Recommendations;
  insightSource?: string;
}
