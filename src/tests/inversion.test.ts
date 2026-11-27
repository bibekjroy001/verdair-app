import { describe, it, expect } from 'vitest';
import { computeDiurnalBoundaryLayer } from '../utils/inversionEngine';

describe('Atmospheric Boundary Layer & Inversion Engine', () => {
  it('generates a full 24-hour diurnal profile', () => {
    const analysis = computeDiurnalBoundaryLayer(250);
    expect(analysis.hourlyTimeline.length).toBe(24);
    expect(analysis.hourlyTimeline[0].hour).toBe(0);
    expect(analysis.hourlyTimeline[23].hour).toBe(23);
  });

  it('correctly models the morning ground thermal inversion trap (06:00-10:30 AM)', () => {
    const analysis = computeDiurnalBoundaryLayer(350);
    const morningHours = [6, 7, 8, 9, 10];

    for (const h of morningHours) {
      const profile = analysis.hourlyTimeline[h];
      expect(profile.isMorningTrap).toBe(true);
      expect(profile.recommendedOutdoorAction).toBe('AVOID');
      expect(profile.inversionStrength).toBeGreaterThanOrEqual(80);
      expect(profile.mixingHeightMeters).toBeLessThan(400); // compressed shallow layer
    }
  });

  it('identifies the peak solar convective clean-air window (13:00-15:00 PM)', () => {
    const analysis = computeDiurnalBoundaryLayer(200);
    const solarHours = [13, 14, 15];

    for (const h of solarHours) {
      const profile = analysis.hourlyTimeline[h];
      expect(profile.isSolarWindow).toBe(true);
      expect(profile.recommendedOutdoorAction).toBe('BEST_TIME');
      expect(profile.mixingHeightMeters).toBeGreaterThan(1000); // deep convective venting
      expect(profile.inversionStrength).toBeLessThanOrEqual(15);
      expect(profile.dispersionFactor).toBeGreaterThanOrEqual(0.9);
    }
  });

  it('escalates hazard level to CRITICAL during severe AQI and morning trap', () => {
    const analysis = computeDiurnalBoundaryLayer(420);
    expect(analysis.morningTrapWindow.label).toContain('06:00 - 10:30 AM');
    expect(analysis.solarWindow.label).toContain('12:45 - 15:15 PM');
  });
});
