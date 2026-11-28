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

  it('flags heat illness, cold stress and fungal infections at the extremes', () => {
    expect(environmentRisks({ temp: 36, humidity: 30, precip: 0, aqi: 40 }).join(' ')).toMatch(/heat stroke/);
    expect(environmentRisks({ temp: 3, humidity: 40, precip: 0, aqi: 40 }).join(' ')).toMatch(/Cold stress/);
    expect(environmentRisks({ temp: 26, humidity: 90, precip: 0, aqi: 40 }).join(' ')).toMatch(/Fungal/);
  });

  it('treats the temperature, humidity and AQI limits as inclusive or exclusive as written', () => {
    expect(environmentRisks({ temp: 22, humidity: 60, precip: 0, aqi: 0 }).join(' ')).toMatch(/dengue/);
    expect(environmentRisks({ temp: 21.9, humidity: 60, precip: 0, aqi: 0 }).join(' ')).not.toMatch(/dengue/);
    expect(environmentRisks({ temp: 20, humidity: 40, precip: 0, aqi: 150 })).toEqual([]);
    expect(environmentRisks({ temp: 20, humidity: 40, precip: 0, aqi: 151 })).toHaveLength(1);
  });

  it('returns nothing for mild, clean conditions', () => {
    expect(environmentRisks({ temp: 20, humidity: 45, precip: 0, aqi: 30 })).toEqual([]);
  });
});