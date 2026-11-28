import { useState } from 'react';
import { AqiRadar } from './AqiRadar';
import { DetailCards } from './BentoCards';
import { InversionTimeline } from './InversionTimeline';
import { NeighbourhoodCard, type Nearby } from './NeighbourhoodCard';
import type { Live } from '../hooks/useLiveAir';
import type { AirReading } from '../utils/airReading';
import { hasColdNights, pickForecast } from '../utils/dayView';
import { REGIME } from '../utils/plantRegime';

interface Props {
  live: Live;
  reading: AirReading;
  winter: boolean;
  nearby: Nearby | null;
  onReport: () => void;
}

const TOGGLE_STYLE = 'px-4 py-2.5 rounded-full text-sm font-semibold text-zinc-800 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500';
const WINTER_SMOG_MIN_AQI = 100;

export function DetailsPanel({ live, reading, winter, nearby, onReport }: Props) {
  const [open, setOpen] = useState(false);
  const { payload } = live;
  const forecast = pickForecast(payload, reading.aqi);
  const winterNote = winter && reading.aqi > WINTER_SMOG_MIN_AQI && payload.plantState.regimeIndex !== REGIME.DUST && hasColdNights(payload);

  return (
    <>
      <div className="w-full max-w-xl mx-auto mt-8 px-4 flex flex-col items-center">
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="details-panel" className={TOGGLE_STYLE}>
          {open ? 'Hide details' : 'Show details'}
        </button>
      </div>

      {open && (
        <div id="details-panel" className="w-full max-w-xl mt-4 px-4 flex flex-col gap-3">
          <DetailCards indoorHacks={payload.recommendations.indoorHacks} impactLedger={payload.recommendations.impactLedger} winter={winter} />
          <AqiRadar reading={reading} />
          <NeighbourhoodCard nearby={nearby} onReport={onReport} />
          {forecast && <InversionTimeline key={live.name} forecast={forecast} winterNote={winterNote} />}
          <p className="text-xs text-zinc-600 dark:text-zinc-400 text-center">
            Readings from Open-Meteo. Advice is {live.source === 'rules' ? 'rule-based' : 'written by AI'}.
          </p>
        </div>
      )}
    </>
  );
}
