import type { LivePayload } from '../types';
import { calculateSubIndex, getCpcbCategory } from './cpcbAqi';

export interface AirReading {
  aqi: number;
  pm25: number;
  pm10: number;
  temp: number;
  humidity: number;
  windSpeed: number;
  advisory: string;
  mainPollutant: string;
}

const POLLUTANT_LABEL = { pm25: 'PM2.5', pm10: 'PM10', no2: 'NO2' } as const;

export function toReading({ cpcbAqi, atmosphere: a }: LivePayload): AirReading {
  const subIndexes = (Object.keys(POLLUTANT_LABEL) as (keyof typeof POLLUTANT_LABEL)[]).map((k) => ({
    label: POLLUTANT_LABEL[k],
    index: calculateSubIndex(a[k], k),
  }));
  const main = subIndexes.reduce((best, s) => (s.index > best.index ? s : best));
  return {
    aqi: cpcbAqi,
    pm25: a.pm25,
    pm10: a.pm10,
    temp: a.temp,
    humidity: a.humidity,
    windSpeed: a.windSpeed,
    advisory: getCpcbCategory(cpcbAqi).healthAdvisory,
    mainPollutant: main.label,
  };
}
