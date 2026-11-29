import type { FogOutlook } from '../../shared/day/fog.ts';
import type { Display, PlantStatePayload, Recommendations } from '../../shared/types.ts';

export interface Telemetry {
  atmosphere: {
    pm25: number;
    pm10: number;
    no2: number;
    coMg: number;
    temp: number;
    humidity: number;
    windSpeed: number;
    precip: number;
    localHour: number;
    condition: string;
    visibilityM: number | null;
    observedAt: string;
    feelsLike: number;
  };
  mixingHeights: (number | null)[];
  hourlyFeelsLike: (number | null)[];
  fog: FogOutlook | null;
  cpcbAqi: number;
  isTrap: boolean;
  isSolarWindow: boolean;
  plantState: PlantStatePayload;
  insightSource: string;
  recommendations: Recommendations;
  display: Display;
}

/** Everything worked out from the readings, before the page-ready `display` is added. */
export type BasePayload = Omit<Telemetry, 'display'>;
