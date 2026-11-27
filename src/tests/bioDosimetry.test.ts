import { describe, it, expect } from 'vitest';
import { calculateBioDose } from '../utils/bioDosimetry';

describe('Clinical Bio-Dosimetry Engine', () => {
  it('calculates baseline inhaled mass accurately for unmasked commuter', () => {
    // Commute VE = 1.50 m3/h. 2 hours exposure at 200 ug/m3 PM2.5. No mask.
    const result = calculateBioDose({
      pm25Concentration: 200,
      durationHours: 2,
      activityLevel: 'COMMUTE',
      maskType: 'NONE',
      persona: 'HEALTHY_ADULT',
    });

    // Unprotected = 1.50 * 2 * 200 = 600 ug
    expect(result.unprotectedMassMicrograms).toBe(600);
    expect(result.inhaledMassMicrograms).toBe(600);
    expect(result.massSparedMicrograms).toBe(0);
    expect(result.riskRating).toBe('TOXIC');
    expect(result.cigaretteEquivalents).toBeCloseTo(600 / 330, 1);
  });

  it('proves 95% particulate mass spared with N95 respirator', () => {
    const result = calculateBioDose({
      pm25Concentration: 200,
      durationHours: 2,
      activityLevel: 'COMMUTE',
      maskType: 'N95',
      persona: 'HEALTHY_ADULT',
    });

    // Inhaled = 600 * (1 - 0.95) = 30 ug
    expect(result.inhaledMassMicrograms).toBe(30);
    expect(result.massSparedMicrograms).toBe(570);
    expect(result.riskRating).toBe('SAFE');
    expect(result.cigarettesSpared).toBeGreaterThan(1.5);
  });

  it('adjusts for pediatric breathing frequency in infant profile', () => {
    const adultResult = calculateBioDose({
      pm25Concentration: 100,
      durationHours: 1,
      activityLevel: 'LIGHT',
      maskType: 'NONE',
      persona: 'HEALTHY_ADULT',
    });

    const infantResult = calculateBioDose({
      pm25Concentration: 100,
      durationHours: 1,
      activityLevel: 'LIGHT',
      maskType: 'NONE',
      persona: 'INFANT_TODDLER',
    });

    // Infant VE is ~45% of adult tidal volume
    expect(infantResult.inhaledMassMicrograms).toBeLessThan(adultResult.inhaledMassMicrograms);
  });

  it('handles zero or negative parameters gracefully', () => {
    const result = calculateBioDose({
      pm25Concentration: 0,
      durationHours: 0,
      activityLevel: 'REST',
      maskType: 'NONE',
      persona: 'HEALTHY_ADULT',
    });

    expect(result.inhaledMassMicrograms).toBe(0);
    expect(result.massSparedMicrograms).toBe(0);
    expect(result.cigaretteEquivalents).toBe(0);
  });
});
