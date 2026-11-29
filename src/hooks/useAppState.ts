import { useState } from 'react';
import { useLiveAir } from './useLiveAir.ts';
import { useNearby } from './useNearby.ts';
import { usePlace } from './usePlace.ts';
import { usePlantFrame } from './usePlantFrame.ts';
import type { Place } from '../../shared/types.ts';

/** Everything the page shows: where we are, the readings, nearby reports and the plant. */
export function useAppState() {
  const { place, choose, retry } = usePlace();
  const { live, isLoading, failure } = useLiveAir(place);
  const { nearby, reload: reloadNearby } = useNearby(place);
  const plant = usePlantFrame(live?.payload.plantState.regimeIndex ?? null);
  const [isReportOpen, setReportOpen] = useState(false);

  return {
    place,
    chooseByUser: (chosen: Place) => choose(chosen, 'user'),
    retry,
    live,
    isLoading,
    failure,
    nearby,
    reloadNearby,
    plant,
    isReportOpen,
    openReport: () => setReportOpen(true),
    closeReport: () => setReportOpen(false),
    // Either answer is enough to show the page: the readings, or the reason they are missing.
    isReady: live !== null || failure !== null,
  };
}

export type AppState = ReturnType<typeof useAppState>;
