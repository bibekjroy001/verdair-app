import { useState } from 'react';
import type { Place } from '../../shared/types.ts';
import { FALLBACK_PLACE, gpsPlace, ipPlace } from '../utils/locate.ts';

/** Tries the device GPS first, then the IP address, then a default city. */
export function useLocate(onSelect: (place: Place) => void) {
  const [isLocating, setIsLocating] = useState(false);

  const locateMe = async () => {
    if (isLocating) return;
    setIsLocating(true);
    try {
      onSelect((await gpsPlace()) ?? (await ipPlace()) ?? FALLBACK_PLACE);
    } finally {
      setIsLocating(false);
    }
  };

  return { isLocating, locateMe };
}
