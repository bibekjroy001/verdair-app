import { useEffect, useState } from 'react';
import type { LivePayload, Place } from '../../shared/types.ts';
import { LivePayloadSchema } from './livePayloadSchema.ts';

export interface Live {
  payload: LivePayload;
  source: string;
  name: string;
  placeSource?: Place['source'];
}

/** Why the readings are missing: told to slow down (429), the human-check pass ran out (403), or the API is down or unreadable. */
export type LoadFailure = { kind: 'rate'; retryAfter: number } | { kind: 'session' } | { kind: 'down' };
type Fetched = { payload: LivePayload } | { failure: LoadFailure };

/** The result for every failure except being rate limited or losing the pass. */
const DOWN: Fetched = { failure: { kind: 'down' } };
const SESSION: Fetched = { failure: { kind: 'session' } };
const DEFAULT_RETRY_SECONDS = 60;

/** Retry-After carries whole seconds; an HTTP date or a missing header falls back to a minute. */
export function retryAfterSeconds(header: string | null): number {
  const seconds = Number(header);
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : DEFAULT_RETRY_SECONDS;
}

async function fetchLive(place: Place): Promise<Fetched> {
  try {
    const response = await fetch(
      `/api/weather/live?lat=${place.lat}&lon=${place.lon}&name=${encodeURIComponent(place.name)}`,
    );
    if (response.status === 429) {
      return { failure: { kind: 'rate', retryAfter: retryAfterSeconds(response.headers.get('Retry-After')) } };
    }
    if (response.status === 403) return SESSION;
    if (!response.ok) return DOWN;
    const parsed = LivePayloadSchema.safeParse(await response.json());
    return parsed.success ? { payload: parsed.data } : DOWN;
  } catch {
    return DOWN;
  }
}

/** Live readings for a place. The previous place's data stays on screen until the new data arrives. */
export function useLiveAir(place: Place | null) {
  const [live, setLive] = useState<Live | null>(null);
  // The place whose request has finished, whether it worked or not.
  const [settledFor, setSettledFor] = useState<Place | null>(null);
  const [failure, setFailure] = useState<LoadFailure | null>(null);

  useEffect(() => {
    if (!place) return;
    let cancelled = false;
    fetchLive(place).then((result) => {
      if (cancelled) return;
      const payload = 'payload' in result ? result.payload : null;
      setLive(
        payload
          ? { payload, source: payload.insightSource ?? 'rules', name: place.name, placeSource: place.source }
          : null,
      );
      setFailure('failure' in result ? result.failure : null);
      setSettledFor(place);
    });
    return () => {
      cancelled = true;
    };
  }, [place]);

  const isLoading = place !== null && settledFor !== place;
  return { live, isLoading, failure: isLoading ? null : failure };
}
