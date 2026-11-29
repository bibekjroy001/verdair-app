import { calculateSubIndex, getCpcbCategory } from './cpcbAqi.ts';
import { isExtremeHeat } from '../day/heat.ts';
import { AQI } from './thresholds.ts';
import type { LivePayload } from '../types.ts';

export type AirInput = Pick<LivePayload, 'cpcbAqi' | 'atmosphere'>;

const POLLUTANT_LABELS: { key: 'pm25' | 'pm10' | 'no2'; label: string }[] = [
  { key: 'pm25', label: 'PM2.5' },
  { key: 'pm10', label: 'PM10' },
  { key: 'no2', label: 'NO2' },
];

/** The pollutant with the highest CPCB sub-index. It is the one that sets the overall AQI. */
export function mainPollutant(atmosphere: LivePayload['atmosphere']): string {
  const subIndexes = POLLUTANT_LABELS.map(({ key, label }) => ({
    label,
    index: calculateSubIndex(atmosphere[key], key),
  }));
  return subIndexes.reduce((best, entry) => (entry.index > best.index ? entry : best)).label;
}

/** One health sentence. Dangerous heat replaces it while the air itself is not the bigger problem. */
export function advisoryFor({ cpcbAqi, atmosphere }: AirInput): string {
  const feelsLike = atmosphere.feelsLike ?? atmosphere.temp;
  const isHeatWarning = cpcbAqi <= AQI.POOR && isExtremeHeat(atmosphere.temp, feelsLike);
  return isHeatWarning
    ? 'The air is fine, but the heat is dangerous. Stay out of the sun and drink water.'
    : getCpcbCategory(cpcbAqi).healthAdvisory;
}
