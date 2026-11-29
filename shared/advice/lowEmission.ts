/** Approximate tailpipe CO2 per passenger-km, rounded from UK government conversion factors. These are estimates, not measurements. */
export const TRANSPORT = [
  { id: 'car', label: 'petrol car', gramsPerKm: 170 },
  { id: 'motorcycle', label: 'motorcycle', gramsPerKm: 114 },
  { id: 'bus', label: 'bus', gramsPerKm: 105 },
  { id: 'metro', label: 'metro or train', gramsPerKm: 35 },
  { id: 'walk_cycle', label: 'walking or cycling', gramsPerKm: 0 },
] as const;

export type TransportId = (typeof TRANSPORT)[number]['id'];

/** Five working days, there and back. */
const WORK_TRIPS_PER_WEEK = 10;
/** The result is rounded to one decimal place of a kilogram, which is 100 grams. */
const GRAMS_PER_TENTH_KG = 100;
const TENTHS_PER_KG = 10;

function gramsPerKm(id: TransportId): number {
  return TRANSPORT.find((mode) => mode.id === id)?.gramsPerKm ?? 0;
}

/** Kilograms of CO2 saved per week by changing a daily commute. `oneWayKm` is the length of one trip. */
export function weeklySavingKg(from: TransportId, to: TransportId, oneWayKm: number): number {
  const grams = (gramsPerKm(from) - gramsPerKm(to)) * oneWayKm * WORK_TRIPS_PER_WEEK;
  return Math.max(0, Math.round(grams / GRAMS_PER_TENTH_KG) / TENTHS_PER_KG);
}
