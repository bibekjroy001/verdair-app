import { useCallback, useEffect, useRef, useState } from 'react';
import type { Place } from '../types';
import { FALLBACK_PLACE, gpsPlace, ipPlace } from '../utils/locate';
import { canReplace, type PlaceSource } from '../utils/placePriority';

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
    ipPlace().then((p) => choose(p ?? { ...FALLBACK_PLACE, source: 'ip' }, 'ip'));
    gpsPlace().then((p) => p && choose(p, 'gps'));
  }, [choose]);

  const retry = useCallback(() => setPlace((p) => (p ? { ...p } : p)), []);

  return { place, choose, retry };
}
