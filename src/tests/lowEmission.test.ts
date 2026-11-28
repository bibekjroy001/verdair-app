import { describe, expect, it } from 'vitest';
import { weeklySavingKg } from '../utils/lowEmission';

describe('weeklySavingKg', () => {
  it('computes a 10 km commute from petrol car to metro', () => {
    expect(weeklySavingKg('car', 'metro', 10)).toBe(13.5);
  });
  it('never returns a negative saving', () => {
    expect(weeklySavingKg('metro', 'car', 10)).toBe(0);
  });
});