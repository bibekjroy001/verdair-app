import { useCallback, useEffect, useRef, useState } from 'react';
import type { Place } from '../../shared/types.ts';
import { FALLBACK_PLACE, gpsPlace, ipPlace } from '../utils/locate.ts';
import { canReplace, type PlaceSource } from '../utils/placePriority.ts';

/** The place on screen. The visitor's own choice beats GPS, which beats the network guess. */
export function usePlace() {
  const [place, setPlace] = useState<Place | null>(null);
  const sourceRef = useRef<PlaceSource | null>(null);

  const choose = useCallback((next: Place, source: PlaceSource) => {
    if (!canReplace(sourceRef.current, source)) return;
    sourceRef.current = source;
    setPlace(next);
  }, []);

  useEffect(() => {
    ipPlace().then((guess) => choose(guess ?? { ...FALLBACK_PLACE, source: 'ip' }, 'ip'));
    gpsPlace().then((exact) => exact && choose(exact, 'gps'));
  }, [choose]);

  // A copy is a new object, so the readings load again for the same place.
  const retry = useCallback(() => setPlace((current) => (current ? { ...current } : current)), []);

  return { place, choose, retry };
}
