import { describe, it, expect } from 'vitest';
import { calculateCrBoxPerformance, FRUGAL_INDOOR_HACKS } from '../utils/crBoxMath';

describe('Corsi-Rosenthal Box & Indoor Shield Engine', () => {
  it('calculates CADR and Air Changes per Hour for standard 4-filter MERV-13 cube', () => {
    const metrics = calculateCrBoxPerformance({
      fanType: 'BOX_FAN_20IN',
      fanSpeed: 'HIGH',
      filterCount: 4,
      filterRating: 'MERV_13',
      filterThicknessInches: 2,
      roomLengthMeters: 5,
      roomWidthMeters: 4,
      roomCeilingMeters: 2.5, // Room volume = 50 m3
    });

    expect(metrics.cadrCfm).toBeGreaterThan(250);
    expect(metrics.cadrM3PerHour).toBeGreaterThan(450);
    expect(metrics.airChangesPerHour).toBeGreaterThanOrEqual(6.0); // Hospital/Clinical grade
    expect(metrics.protectionTier).toBe('HOSPITAL_GRADE');
    expect(metrics.costSavingsUsd).toBeGreaterThan(150); // Massive savings over $400 HEPA
  });

  it('verifies particle clearance time kinetics', () => {
    const metrics = calculateCrBoxPerformance({
      fanType: 'BOX_FAN_20IN',
      fanSpeed: 'MEDIUM',
      filterCount: 4,
      filterRating: 'MERV_13',
      filterThicknessInches: 1,
      roomLengthMeters: 6,
      roomWidthMeters: 5,
      roomCeilingMeters: 3, // Room volume = 90 m3
    });

    // 90% clearance time should be reasonable (under 60 minutes)
    expect(metrics.timeTo90PercentClearanceMinutes).toBeLessThan(60);
    expect(metrics.timeTo99PercentClearanceMinutes).toBeGreaterThan(metrics.timeTo90PercentClearanceMinutes);
  });

  it('validates frugal indoor air hacks data completeness', () => {
    expect(FRUGAL_INDOOR_HACKS.length).toBeGreaterThanOrEqual(4);
    const preIgnition = FRUGAL_INDOOR_HACKS.find(h => h.title.includes('Pre-Ignition'));
    expect(preIgnition).toBeDefined();
    expect(preIgnition?.cost).toContain('$0');
    expect(preIgnition?.efficacy).toContain('78%');
  });
});
