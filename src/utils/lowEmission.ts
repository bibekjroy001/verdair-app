/** Approximate tailpipe CO2e per passenger-km (UK DESNZ conversion factors, rounded). Estimates, not measurements. */
export const TRANSPORT = [
  { id: 'car', label: 'petrol car', gPerKm: 170 },
  { id: 'motorcycle', label: 'motorcycle', gPerKm: 114 },
  { id: 'bus', label: 'bus', gPerKm: 105 },
  { id: 'metro', label: 'metro or train', gPerKm: 35 },
  { id: 'walk_cycle', label: 'walking or cycling', gPerKm: 0 },
] as const;

export type TransportId = (typeof TRANSPORT)[number]['id'];

const WORK_TRIPS_PER_WEEK = 10;

const find = (id: TransportId) => TRANSPORT.find((t) => t.id === id)!;

/** kg of CO2e saved per week by swapping a daily commute (one-way km, five days, both ways). */
export function weeklySavingKg(from: TransportId, to: TransportId, oneWayKm: number): number {
  const grams = (find(from).gPerKm - find(to).gPerKm) * oneWayKm * WORK_TRIPS_PER_WEEK;
  return Math.max(0, Math.round(grams / 100) / 10);
}