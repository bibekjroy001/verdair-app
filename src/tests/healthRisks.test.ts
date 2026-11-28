import { describe, expect, it } from 'vitest';
import { environmentRisks } from '../utils/healthRisks';

describe('environmentRisks', () => {
  it('flags mosquito and water-borne disease in warm, wet weather', () => {
    const r = environmentRisks({ temp: 29, humidity: 85, precip: 2, aqi: 60 }).join(' ');
    expect(r).toMatch(/dengue/);
    expect(r).toMatch(/cholera/);
  });

  it('flags flu in cool, dry air and breathing problems in polluted air', () => {
    expect(environmentRisks({ temp: 8, humidity: 40, precip: 0, aqi: 40 }).join(' ')).toMatch(/Flu/);
    expect(environmentRisks({ temp: 20, humidity: 40, precip: 0, aqi: 300 }).join(' ')).toMatch(/Asthma/);
  });

  it('returns nothing for mild, clean conditions', () => {
    expect(environmentRisks({ temp: 20, humidity: 45, precip: 0, aqi: 30 })).toEqual([]);
  });
});