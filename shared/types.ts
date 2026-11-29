import type { AqiTone, RoutineAdvice } from './advice/airQualityAdvice.ts';
import type { Forecast } from './day/forecastBars.ts';
import type { FogOutlook } from './day/fog.ts';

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
  /** `airChangesPerHour`: air changes per hour that a Corsi-Rosenthal filter box aims for. `clearanceMinutes`: time to clear 90% of the dust. */
  indoorHacks: { airChangesPerHour: number; clearanceMinutes: number; dampMopping: string; exhaustTiming: string };
  /** `pm25SparedUg`: µg of fine dust an N95 keeps out of the lungs over a long day outdoors. `cigarettesAvoided`: that same dose as cigarettes. */
  impactLedger: { pm25SparedUg: number; cigarettesAvoided: number; explanation: string };
}

/** One card in the details panel. The server writes every word and number. */
export interface InfoCard {
  title: string;
  text?: string;
  highlight?: { value: string; unit: string };
  bullets?: string[];
  footnote?: string;
}

/** Everything the page shows that is worked out from the readings, ready to render. */
export interface Display {
  headline: { label: string; tone: AqiTone };
  advisory: string;
  mainPollutant: string;
  forecast: Forecast | null;
  cards: InfoCard[];
}

/** The live-conditions response that the server sends and the app reads. */
export interface LivePayload {
  cpcbAqi: number;
  atmosphere: {
    pm25: number;
    pm10: number;
    no2: number;
    temp: number;
    humidity: number;
    windSpeed: number;
    localHour: number;
    condition: string;
    observedAt?: string;
    feelsLike?: number;
  };
  /** Hourly mixing heights in metres for the local day: how high the air mixes. */
  mixingHeights: (number | null)[];
  hourlyFeelsLike?: (number | null)[];
  fog?: FogOutlook | null;
  plantState: PlantStatePayload;
  recommendations: Recommendations;
  insightSource?: string;
  display: Display;
}

/** A kind of smoke report the person can file. The server owns the list. */
export interface ReportOption {
  id: string;
  label: string;
  description: string;
}

/** The neighbourhood card, ready to render: every sentence is written by the server. */
export interface Nearby {
  headline: string;
  breakdown: string[];
  note: string;
  categories: ReportOption[];
}
