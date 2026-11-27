import { describe, it, expect } from 'vitest';
import { computePlantBioStatus } from '../components/RealisticPlant';

describe('RealisticPlant Bio-Sentinel Physics', () => {
  it('returns thriving state under clean air conditions', () => {
    const status = computePlantBioStatus(35, 18, 22, false);
    expect(status.stage).toBe('thriving');
    expect(status.leafAngleDeg).toBe(0);
    expect(status.turgorScore).toBeGreaterThanOrEqual(90);
    expect(status.sootDustOpacity).toBe(0);
    expect(status.marginBrowning).toBe(false);
  });

  it('triggers stomatal clogging when AQI is poor', () => {
    const status = computePlantBioStatus(145, 85, 20, false);
    expect(status.stage).toBe('stomata_clogged');
    expect(status.leafAngleDeg).toBe(-22);
    expect(status.marginBrowning).toBe(true);
    expect(status.turgorScore).toBe(58);
  });

  it('triggers severe wilting when nocturnal morning inversion trap is active', () => {
    const status = computePlantBioStatus(240, 160, 12, true);
    expect(status.stage).toBe('severe_smog');
    expect(status.leafAngleDeg).toBe(-38);
    expect(status.sootDustOpacity).toBe(0.65);
    expect(status.label).toContain('Wilting');
  });

  it('drops into emergency cellular desiccation when AQI exceeds 300', () => {
    const status = computePlantBioStatus(385, 260, 15, false);
    expect(status.stage).toBe('hazardous');
    expect(status.leafAngleDeg).toBe(-52);
    expect(status.turgorScore).toBe(12);
    expect(status.sootDustOpacity).toBeGreaterThan(0.8);
  });
});
