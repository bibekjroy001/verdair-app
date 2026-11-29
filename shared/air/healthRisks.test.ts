import { describe, expect, it } from 'vitest';
import { listEnvironmentRisks } from './healthRisks.ts';

describe('listEnvironmentRisks', () => {
  it('flags mosquito and water-borne disease in warm, wet weather', () => {
    const r = listEnvironmentRisks({ temp: 29, humidity: 85, precip: 2, aqi: 60 }).join(' ');
    expect(r).toMatch(/dengue/);
    expect(r).toMatch(/cholera/);
  });

  it('flags mosquitoes after rain even when the air is dry', () => {
    expect(listEnvironmentRisks({ temp: 25, humidity: 30, precip: 1, aqi: 40 }).join(' ')).toMatch(/dengue/);
  });

  it('flags flu in cool, dry air and breathing problems in polluted air', () => {
    expect(listEnvironmentRisks({ temp: 8, humidity: 40, precip: 0, aqi: 40 }).join(' ')).toMatch(/Flu/);
    expect(listEnvironmentRisks({ temp: 20, humidity: 40, precip: 0, aqi: 300 }).join(' ')).toMatch(/Asthma/);
  });

  it('flags heat illness, cold stress and fungal infections at the extremes', () => {
    expect(listEnvironmentRisks({ temp: 36, humidity: 30, precip: 0, aqi: 40 }).join(' ')).toMatch(/heat stroke/);
    expect(listEnvironmentRisks({ temp: 3, humidity: 40, precip: 0, aqi: 40 }).join(' ')).toMatch(/Cold stress/);
    expect(listEnvironmentRisks({ temp: 26, humidity: 90, precip: 0, aqi: 40 }).join(' ')).toMatch(/Fungal/);
  });

  it('treats the temperature, humidity and AQI limits as inclusive or exclusive as written', () => {
    expect(listEnvironmentRisks({ temp: 22, humidity: 60, precip: 0, aqi: 0 }).join(' ')).toMatch(/dengue/);
    expect(listEnvironmentRisks({ temp: 21.9, humidity: 60, precip: 0, aqi: 0 }).join(' ')).not.toMatch(/dengue/);
    expect(listEnvironmentRisks({ temp: 20, humidity: 40, precip: 0, aqi: 150 })).toEqual([]);
    expect(listEnvironmentRisks({ temp: 20, humidity: 40, precip: 0, aqi: 151 })).toHaveLength(1);
  });

  it('returns nothing for mild, clean conditions', () => {
    expect(listEnvironmentRisks({ temp: 20, humidity: 45, precip: 0, aqi: 30 })).toEqual([]);
  });
});
