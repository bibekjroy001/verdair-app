import { describe, it, expect } from 'vitest';
import { findPresetMatch } from '../utils/locationMatch';

const PRESETS = [
  { name: 'New Delhi', lat: 28.6139, lon: 77.2090 },
  { name: 'London', lat: 51.5074, lon: -0.1278 },
];

describe('findPresetMatch', () => {
  it('does not match London, Ontario to the London UK preset', () => {
    expect(findPresetMatch(PRESETS, { lat: 42.98, lon: -81.23 })).toBeUndefined();
  });

  it('requires proximity on both latitude and longitude', () => {
    // Same latitude as London UK, but far away in longitude.
    expect(findPresetMatch(PRESETS, { lat: 51.51, lon: -81.23 })).toBeUndefined();
  });

  it('matches exact preset coordinates', () => {
    expect(findPresetMatch(PRESETS, { lat: 28.6139, lon: 77.2090 })?.name).toBe('New Delhi');
  });
});
