import { plainAqiLabel } from '../../shared/advice/airQualityAdvice.ts';
import { buildInfoCards } from '../../shared/advice/infoCards.ts';
import { advisoryFor, mainPollutant } from '../../shared/air/airReading.ts';
import { seasonInfo } from '../../shared/air/season.ts';
import { AQI } from '../../shared/air/thresholds.ts';
import { hasColdNights, isHeatHeadline, pickForecast } from '../../shared/day/dayView.ts';
import { REGIME } from '../../shared/plant/plantRegime.ts';
import type { Display, LivePayload } from '../../shared/types.ts';

const WINTER_NOTE = 'Winter smog season: cold nights trap smoke near the ground, so mornings are the worst.';

/** The parts of the payload that the display text is worked out from. */
export type DisplaySource = Pick<
  LivePayload,
  'cpcbAqi' | 'atmosphere' | 'mixingHeights' | 'hourlyFeelsLike' | 'plantState' | 'recommendations'
>;

/** The month (0 = January) at the place. It is read from the place's own local time of observation. */
function localMonth(observedAt: string | undefined): number {
  const month = Number(observedAt?.slice(5, 7));
  return month >= 1 && month <= 12 ? month - 1 : new Date().getUTCMonth();
}

/** Works out the ready-to-show text for the page from the payload. */
export function buildDisplay(payload: DisplaySource, lat: number, lon: number): Display {
  const aqi = payload.cpcbAqi;
  const winter = seasonInfo(lat, lon, localMonth(payload.atmosphere.observedAt)).winter;
  const isSmogSeason =
    winter && aqi > AQI.FINE && payload.plantState.regimeIndex !== REGIME.DUST && hasColdNights(payload);
  const forecast = pickForecast(payload, aqi);

  return {
    headline: isHeatHeadline(payload, aqi) ? { label: 'Extreme heat', tone: 'bad' } : plainAqiLabel(aqi),
    advisory: advisoryFor(payload),
    mainPollutant: mainPollutant(payload.atmosphere),
    forecast: forecast && { ...forecast, winterNote: isSmogSeason ? WINTER_NOTE : null },
    cards: buildInfoCards(payload.recommendations, winter),
  };
}
