import { lazy, Suspense } from 'react';
import type { Nearby, Place } from '../../../shared/types.ts';
import type { Live, LoadFailure } from '../../hooks/useLiveAir.ts';
import { LoadStatus } from './LoadStatus.tsx';
import { StatusHeader } from './StatusHeader.tsx';
import { TodayCard } from './TodayCard.tsx';

// The details sit below the first screen, so they load after the headline is on screen.
const DetailsPanel = lazy(() =>
  import('../details/DetailsPanel.tsx').then((module) => ({ default: module.DetailsPanel })),
);

interface Props {
  live: Live | null;
  isLoading: boolean;
  failure: LoadFailure | null;
  place: Place | null;
  nearby: Nearby | null;
  onRetry: () => void;
  onReport: () => void;
}

/** The readings once they have loaded, otherwise the loading or failure message. */
export function LiveContent({ live, isLoading, failure, place, nearby, onRetry, onReport }: Props) {
  if (!live) return <LoadStatus failure={failure} placeName={place?.name} onRetry={place ? onRetry : undefined} />;
  const { plantState, cpcbAqi, atmosphere, display, recommendations, fog } = live.payload;
  return (
    <>
      <StatusHeader
        plantState={plantState}
        aqi={cpcbAqi}
        temperature={atmosphere.temp}
        observedAt={atmosphere.observedAt}
        isLoading={isLoading}
        locationName={live.name}
        condition={atmosphere.condition}
        feelsLike={atmosphere.feelsLike}
        headline={display.headline}
      />
      <TodayCard routine={recommendations.routine} fog={fog} />
      <Suspense fallback={null}>
        <DetailsPanel live={live} nearby={nearby} onReport={onReport} />
      </Suspense>
    </>
  );
}
