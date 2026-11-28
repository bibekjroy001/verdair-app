export interface AqiCategory {
  category: 'Good' | 'Satisfactory' | 'Moderate' | 'Poor' | 'Very Poor' | 'Severe' | 'Severe+';
  healthAdvisory: string;
}

/** Upper AQI bound of each CPCB band, in order. */
const BANDS: [number, AqiCategory][] = [
  [50, { category: 'Good', healthAdvisory: 'Air quality is minimal risk. Enjoy outdoor activities freely.' }],
  [100, { category: 'Satisfactory', healthAdvisory: 'Minor breathing discomfort to sensitive people with lung/heart disease.' }],
  [200, { category: 'Moderate', healthAdvisory: 'Breathing discomfort to people with lungs, asthma and heart diseases.' }],
  [300, { category: 'Poor', healthAdvisory: 'Breathing discomfort to most people on prolonged exposure.' }],
  [400, { category: 'Very Poor', healthAdvisory: 'Respiratory illness on prolonged exposure. Pronounced effect on lung & heart patients.' }],
  [500, { category: 'Severe', healthAdvisory: 'Affects healthy people and seriously impacts those with existing diseases. Emergency level.' }],
  [Infinity, { category: 'Severe+', healthAdvisory: 'Public health emergency. Immediate hazardous toxicity. Mask and seal indoors!' }],
];

export function getCpcbCategory(aqi: number): AqiCategory {
  return (BANDS.find(([max]) => aqi <= max) ?? BANDS[BANDS.length - 1])[1];
}
