import { useCallback, useEffect, useRef, useState } from 'react';
import type { Nearby } from '../components/NeighbourhoodCard';
import type { Place } from '../types';

/** Neighbourhood reports for a place. Data is tied to its place, so nothing carries over to another one. */
export function useNearby(place: Place | null) {
  const [entry, setEntry] = useState<{ place: Place; data: Nearby | null } | null>(null);
  const latest = useRef(place);

  const reload = useCallback(() => {
    if (!place) return;
    fetch(`/api/community/nearby?lat=${place.lat}&lon=${place.lon}`)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((data: Nearby | null) => latest.current === place && setEntry({ place, data }));
  }, [place]);

  useEffect(() => {
    latest.current = place;
    reload();
  }, [place, reload]);

  return { nearby: entry?.place === place ? entry.data : null, reload };
}
