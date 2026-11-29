import { useCallback, useEffect, useRef, useState } from 'react';
import type { Nearby, Place } from '../../shared/types.ts';

/** Neighbourhood reports for a place. Data is tied to its place, so nothing carries over to another one. */
export function useNearby(place: Place | null) {
  const [entry, setEntry] = useState<{ place: Place; data: Nearby | null } | null>(null);
  // Lets a slow answer for an old place be ignored.
  const currentPlace = useRef(place);

  const reload = useCallback(() => {
    if (!place) return;
    fetch(`/api/community/nearby?lat=${place.lat}&lon=${place.lon}`)
      .then((response) => (response.ok ? response.json() : null))
      .catch(() => null)
      .then((data: Nearby | null) => currentPlace.current === place && setEntry({ place, data }));
  }, [place]);

  useEffect(() => {
    currentPlace.current = place;
    reload();
  }, [place, reload]);

  return { nearby: entry?.place === place ? entry.data : null, reload };
}
