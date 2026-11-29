import { describe, expect, it } from 'vitest';
import { describeNearby } from './nearbyView.ts';
import type { CommunitySummary } from './community.ts';

const summary = (over: Partial<CommunitySummary>): CommunitySummary => ({
  total: 0,
  byCategory: {},
  newestMinutesAgo: null,
  radiusKm: 5,
  persistent: false,
  ...over,
});

describe('describeNearby', () => {
  it('says so when nobody reported anything', () => {
    expect(describeNearby(summary({})).headline).toBe('No smoke reports within 5 km in the last 24 hours.');
    expect(describeNearby(summary({})).breakdown).toEqual([]);
  });

  it('counts reports by category with a readable age', () => {
    const view = describeNearby(
      summary({ total: 3, byCategory: { waste_burning: 2, diesel_genset: 1 }, newestMinutesAgo: 12 }),
    );
    expect(view.headline).toBe('3 reports within 5 km in the last 24 hours. Latest 12 min ago.');
    expect(view.breakdown).toEqual(['Burning waste: 2', 'Diesel generator: 1']);
  });

  it('uses singular wording, hours for older reports and "just now" for new ones', () => {
    expect(describeNearby(summary({ total: 1, newestMinutesAgo: 150 })).headline).toBe(
      '1 report within 5 km in the last 24 hours. Latest 3 h ago.',
    );
    expect(describeNearby(summary({ total: 1, newestMinutesAgo: 0 })).headline).toMatch(/Latest just now./);
    expect(describeNearby(summary({ total: 1, newestMinutesAgo: null })).headline).toMatch(/Latest just now./);
  });

  it('labels an unknown category generically and lists every report type for the form', () => {
    const view = describeNearby(summary({ total: 1, byCategory: { unknown: 1 } as never }));
    expect(view.breakdown).toEqual(['Smoke report: 1']);
    expect(view.categories.map((category) => category.id)).toEqual([
      'waste_burning',
      'diesel_genset',
      'construction_dust',
      'vehicular_idling',
      'industrial_smoke',
    ]);
    expect(view.note).toMatch(/not verified/);
  });
});
