import { useEffect, useState } from 'react';
import { z } from 'zod';
import type { Place } from '../../shared/types.ts';

export interface Suggestion extends Place {
  id: string;
  country?: string;
}

const SuggestionSchema = z.object({
  id: z.string(),
  name: z.string(),
  lat: z.number(),
  lon: z.number(),
  country: z.string().optional(),
});
const ResponseSchema = z.object({ results: z.array(SuggestionSchema) });

const MIN_QUERY_LENGTH = 2;
/** The server's result cap (MAX_RESULTS in server/geo.ts); the list never shows more than this. */
const MAX_RESULTS = 5;
const SEARCH_DEBOUNCE_MS = 200;

export type SearchStatus = 'idle' | 'loading' | 'ready' | 'empty' | 'failed';

/** What the server said about one query. Results are only shown while that query is still the one typed. */
interface Answer {
  query: string;
  items: Suggestion[];
  failed: boolean;
}

/** Returns null for an error status (such as 429) or a body that does not match; a network error throws. */
async function searchPlaces(query: string, signal: AbortSignal): Promise<Suggestion[] | null> {
  const response = await fetch(`/api/location/search?q=${encodeURIComponent(query)}`, { signal });
  if (!response.ok) return null;
  const parsed = ResponseSchema.safeParse(await response.json());
  return parsed.success ? parsed.data.results.slice(0, MAX_RESULTS) : null;
}

function statusOf(trimmedQuery: string, answer: Answer | null): SearchStatus {
  if (trimmedQuery.length < MIN_QUERY_LENGTH) return 'idle';
  if (!answer) return 'loading';
  if (answer.failed) return 'failed';
  return answer.items.length > 0 ? 'ready' : 'empty';
}

/** City suggestions for the typed text. It waits a moment after each key press before asking the server. */
export function useSuggestions(query: string): { items: Suggestion[]; status: SearchStatus } {
  const [answer, setAnswer] = useState<Answer | null>(null);
  const trimmed = query.trim();

  useEffect(() => {
    if (trimmed.length < MIN_QUERY_LENGTH) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const items = await searchPlaces(trimmed, controller.signal).catch(() => null);
      // Ignore the answer when a newer key press has replaced this request.
      if (controller.signal.aborted) return;
      setAnswer({ query: trimmed, items: items ?? [], failed: items === null });
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed]);

  const current = answer?.query === trimmed ? answer : null;
  return { items: current?.items ?? [], status: statusOf(trimmed, current) };
}
