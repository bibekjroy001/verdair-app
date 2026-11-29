import { useState } from 'react';
import type { Nearby } from '../../../shared/types.ts';
import type { Live } from '../../hooks/useLiveAir.ts';
import { FOCUS, PILL_BUTTON, TEXT_SUBTLE, UNDERLINED } from '../ui.ts';
import { HourlyForecast } from './HourlyForecast.tsx';
import { InfoCards } from './InfoCards.tsx';
import { NeighbourhoodCard } from './NeighbourhoodCard.tsx';
import { PollutionNumbers } from './PollutionNumbers.tsx';

interface Props {
  live: Live;
  nearby: Nearby | null;
  onReport: () => void;
}

const LINK = `${UNDERLINED} ${FOCUS}`;
const NEW_TAB = <span className="sr-only"> (opens in a new tab)</span>;

/** Open-Meteo asks for credit (CC BY 4.0) and OpenStreetMap for its copyright notice wherever its place names are shown. */
function Attribution({ source }: { source: string }) {
  return (
    <p className={`text-xs ${TEXT_SUBTLE} text-center`}>
      Readings from{' '}
      <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" className={LINK}>
        Open-Meteo.com
        {NEW_TAB}
      </a>{' '}
      (CC BY 4.0). Place names &copy;{' '}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className={LINK}>
        OpenStreetMap contributors
        {NEW_TAB}
      </a>
      . Advice is {source === 'rules' ? 'rule-based' : 'written by AI'}.
    </p>
  );
}

function DetailsBody({ live, nearby, onReport }: Props) {
  const { atmosphere, display } = live.payload;

  return (
    <div id="details-panel" className="w-full max-w-xl mt-4 px-4 flex flex-col gap-3">
      <InfoCards cards={display.cards} />
      <PollutionNumbers atmosphere={atmosphere} advisory={display.advisory} mainPollutant={display.mainPollutant} />
      <NeighbourhoodCard nearby={nearby} onReport={onReport} />
      {display.forecast && <HourlyForecast key={live.name} forecast={display.forecast} />}
      <Attribution source={live.source} />
    </div>
  );
}

export function DetailsPanel(props: Props) {
  const [isOpen, setOpen] = useState(false);

  return (
    <>
      <div className="w-full max-w-xl mx-auto mt-8 px-4 flex flex-col items-center">
        <button
          type="button"
          onClick={() => setOpen((wasOpen) => !wasOpen)}
          aria-expanded={isOpen}
          aria-controls="details-panel"
          className={`px-4 ${PILL_BUTTON}`}
        >
          {isOpen ? 'Hide details' : 'Show details'}
        </button>
      </div>
      {isOpen && <DetailsBody {...props} />}
    </>
  );
}
