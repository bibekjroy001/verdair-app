import { REPORT_CATEGORIES, categoryLabel } from '../../shared/input/communityCategories.ts';
import type { Nearby } from '../../shared/types.ts';
import type { CommunitySummary } from './community.ts';

const MINUTES_PER_HOUR = 60;
const NOTE = 'Reports come from neighbours, are anonymous and are not verified. They expire after 24 hours.';

function timeAgo(minutes: number): string {
  if (minutes < 1) return 'just now';
  if (minutes < MINUTES_PER_HOUR) return `${minutes} min ago`;
  return `${Math.round(minutes / MINUTES_PER_HOUR)} h ago`;
}

function headlineFor(summary: CommunitySummary): string {
  const { total, radiusKm } = summary;
  if (total === 0) return `No smoke reports within ${radiusKm} km in the last 24 hours.`;
  const noun = total === 1 ? 'report' : 'reports';
  const latest = timeAgo(summary.newestMinutesAgo ?? 0);
  return `${total} ${noun} within ${radiusKm} km in the last 24 hours. Latest ${latest}.`;
}

/** Turns the raw counts into the sentences and report types the neighbourhood card shows. */
export function describeNearby(summary: CommunitySummary): Nearby {
  return {
    headline: headlineFor(summary),
    breakdown: Object.entries(summary.byCategory).map(([id, count]) => `${categoryLabel(id)}: ${count}`),
    note: NOTE,
    categories: REPORT_CATEGORIES.map((category) => ({ ...category })),
  };
}
