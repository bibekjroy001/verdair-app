export interface SeasonInfo {
  winter: boolean;
  note: string;
}

/** Rough box (in degrees) around the Indo-Gangetic plain and nearby states, where farmers burn crop stubble. */
const NORTH_INDIA = { latMin: 22, latMax: 33, lonMin: 72, lonMax: 90 };
/** Closer to the equator than this (in degrees), cold nights do not trap smog near the ground. */
const WINTER_MIN_LATITUDE_DEG = 20;

/** Months are numbered from 0, so January is 0. A range with `from` after `to` runs over the new year. */
interface MonthRange {
  from: number;
  to: number;
}
const STUBBLE_MONTHS: MonthRange = { from: 9, to: 10 }; // October and November
const NORTH_WINTER_MONTHS: MonthRange = { from: 10, to: 1 }; // November to February
const SOUTH_WINTER_MONTHS: MonthRange = { from: 5, to: 7 }; // June to August

const STUBBLE_NOTE = 'Crop-stubble burning in nearby farmland adds to the smoke.';
const WINTER_NOTE =
  'Winter smog season: cold, calm nights trap pollution near the ground, worst from 6 to 10:30 AM. Common winter sources: burning wood, coal or waste for warmth, bonfires and idling traffic.';

function isMonthInRange(month: number, { from, to }: MonthRange): boolean {
  const runsOverNewYear = from > to;
  return runsOverNewYear ? month >= from || month <= to : month >= from && month <= to;
}

const isInNorthIndia = (lat: number, lon: number): boolean =>
  lat >= NORTH_INDIA.latMin && lat <= NORTH_INDIA.latMax && lon >= NORTH_INDIA.lonMin && lon <= NORTH_INDIA.lonMax;

function isWinter(lat: number, month: number): boolean {
  if (Math.abs(lat) < WINTER_MIN_LATITUDE_DEG) return false;
  return isMonthInRange(month, lat >= 0 ? NORTH_WINTER_MONTHS : SOUTH_WINTER_MONTHS);
}

const isStubbleSeason = (lat: number, lon: number, month: number): boolean =>
  isInNorthIndia(lat, lon) && isMonthInRange(month, STUBBLE_MONTHS);

/** Winter smog advice for a place and month (0 = January). The tropics are left out: they have no cold smog nights. */
export function seasonInfo(lat: number, lon: number, month: number): SeasonInfo {
  const winter = isWinter(lat, month);
  // October is not winter yet, but the stubble smoke already reaches northern India.
  const stubbleNote = isStubbleSeason(lat, lon, month) ? ` ${STUBBLE_NOTE}` : '';
  const seasonNote = winter ? WINTER_NOTE : 'Not winter smog season here.';
  return { winter, note: `${seasonNote}${stubbleNote}` };
}
