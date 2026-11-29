export type PlaceSource = 'ip' | 'gps' | 'user';

const VERDICT_RANK: Record<PlaceSource, number> = { ip: 1, gps: 2, user: 3 };

/** The person's own choice beats GPS, and GPS beats the network guess. A later, weaker source never overrides. */
export const canReplace = (current: PlaceSource | null, next: PlaceSource): boolean =>
  current === null || VERDICT_RANK[next] >= VERDICT_RANK[current];
