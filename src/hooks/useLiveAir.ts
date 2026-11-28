import { useEffect, useState } from 'react';
import type { LivePayload, Place } from '../types';

export interface Live {
  payload: LivePayload;
  source: string;
  name: string;
  placeSource?: Place['source'];
}

async function fetchLive(place: Place): Promise<LivePayload | null> {
  try {
    const res = await fetch(`/api/weather/live?lat=${place.lat}&lon=${place.lon}&name=${encodeURIComponent(place.name)}`);
    return res.ok ? ((await res.json()) as LivePayload) : null;
  } catch {
    return null;
  }
}

/** Live readings for a place. The previous place's data stays on screen until the new data arrives. */
export function useLiveAir(place: Place | null) {
  const [live, setLive] = useState<Live | null>(null);
  const [settledFor, setSettledFor] = useState<Place | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!place) return;
    let cancelled = false;
    fetchLive(place).then((server) => {
      if (cancelled) return;
      setLive(server ? { payload: server, source: server.insightSource ?? 'rules', name: place.name, placeSource: place.source } : null);
      setFailed(!server);
      setSettledFor(place);
    });
    return () => {
      cancelled = true;
    };
  }, [place]);

  const isLoading = place !== null && settledFor !== place;
  return { live, isLoading, loadFailed: failed && !isLoading };
}
