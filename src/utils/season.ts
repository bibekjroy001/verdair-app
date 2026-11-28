export interface SeasonInfo {
  winter: boolean;
  note: string;
}

const inNorthIndia = (lat: number, lon: number) => lat >= 22 && lat <= 33 && lon >= 72 && lon <= 90;

/** Winter smog context from latitude and month (0 = January). Tropics are excluded: they have no winter inversion. */
export function seasonInfo(lat: number, lon: number, month: number): SeasonInfo {
  const winter = Math.abs(lat) >= 20 && (lat >= 0 ? month >= 10 || month <= 1 : month >= 5 && month <= 7);
  if (!winter) return { winter, note: 'Not winter smog season here.' };
  const stubble = inNorthIndia(lat, lon) && month >= 9 && month <= 10 ? ' Crop-stubble burning in nearby farmland adds to it.' : '';
  return {
    winter,
    note: `Winter smog season: cold, calm nights trap pollution near the ground, worst from 6 to 10:30 AM. Common winter sources: burning wood, coal or waste for warmth, bonfires and idling traffic.${stubble}`,
  };
}