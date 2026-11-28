import React from 'react';
import { CARD, CARD_TITLE, FOCUS } from './ui';
import { categoryLabel } from '../utils/communityCategories';

export interface Nearby {
  total: number;
  byCategory: Record<string, number>;
  newestMinutesAgo: number | null;
  radiusKm: number;
}

const ago = (m: number) => (m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`);

export const NeighbourhoodCard: React.FC<{ nearby: Nearby | null; onReport: () => void }> = ({ nearby, onReport }) => (
  <section aria-labelledby="hood-title" className={CARD}>
    <h3 id="hood-title" className={CARD_TITLE}>Your neighbourhood</h3>
    {!nearby ? (
      <p className="text-sm text-zinc-700 dark:text-zinc-300">Checking for reports nearby&hellip;</p>
    ) : nearby.total === 0 ? (
      <p className="text-sm text-zinc-800 dark:text-zinc-100">No smoke reports within {nearby.radiusKm} km in the last 24 hours.</p>
    ) : (
      <>
        <p className="text-sm text-zinc-800 dark:text-zinc-100">
          {nearby.total} {nearby.total === 1 ? 'report' : 'reports'} within {nearby.radiusKm} km in the last 24 hours. Latest {ago(nearby.newestMinutesAgo ?? 0)}.
        </p>
        <ul className="mt-2 space-y-0.5 text-sm text-zinc-700 dark:text-zinc-300 list-disc pl-4">
          {Object.entries(nearby.byCategory).map(([id, n]) => (
            <li key={id}>{categoryLabel(id)}: {n}</li>
          ))}
        </ul>
      </>
    )}
    <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">Reports come from neighbours, are anonymous and are not verified. They expire after 24 hours.</p>
    <button
      type="button"
      onClick={onReport}
      className={`mt-2 text-sm font-semibold text-emerald-800 dark:text-emerald-400 underline underline-offset-2 rounded ${FOCUS}`}
    >
      See smoke or burning? Report it
    </button>
  </section>
);