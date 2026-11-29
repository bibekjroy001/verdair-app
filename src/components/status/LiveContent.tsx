import type { Nearby, Place } from '../../../shared/types.ts';
import type { Live, LoadFailure } from '../../hooks/useLiveAir.ts';
import { DetailsPanel } from '../details/DetailsPanel.tsx';
import { LoadStatus } from './LoadStatus.tsx';
import { StatusHeader } from './StatusHeader.tsx';
import { TodayCard } from './TodayCard.tsx';

interface Props {
  live: Live | null;
  isLoading: boolean;
  failure: LoadFailure | null;
  place: Place | null;
  nearby: Nearby | null;
  onRetry: () => void;
  onReport: () => void;
}

const LOCATION_NOTES: Partial<Record<NonNullable<Place['source']>, string>> = {
  gps: 'your GPS location',
  ip: 'approximate, from your network',
};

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
        locationNote={live.placeSource && LOCATION_NOTES[live.placeSource]}
        condition={atmosphere.condition}
        feelsLike={atmosphere.feelsLike}
        headline={display.headline}
      />
      <TodayCard routine={recommendations.routine} fog={fog} />
      <DetailsPanel live={live} nearby={nearby} onReport={onReport} />
    </>
  );
}
