import { describe, expect, it } from 'vitest';
import { REGIME } from '../shared/plant/plantRegime.ts';

/** The plant page is plain JavaScript, so these tests guard the data the server and the page must agree on. */
interface Regime {
  id: string;
  scene: Record<string, unknown>;
  plant: Record<string, unknown>;
  wind: Record<string, unknown>;
  particles: Record<string, unknown>;
}

const REGIMES_MODULE = '../public/plant/regimes/index.js';
const { WEATHER_REGIMES } = (await import(/* @vite-ignore */ REGIMES_MODULE)) as { WEATHER_REGIMES: Regime[] };

/** Order matters: the server sends a regime index, and the page reads the array at that position. */
const ID_BY_INDEX: Record<number, string> = {
  [REGIME.SMOG]: 'morning-smog',
  [REGIME.CLEAR]: 'clear-breeze',
  [REGIME.FOG]: 'heavy-fog',
  [REGIME.HAZE]: 'smoky-haze',
  [REGIME.DUST]: 'dust-storm',
  [REGIME.RAIN]: 'fresh-rain',
  [REGIME.FROST]: 'freezing-frost',
  [REGIME.HEAT]: 'summer-heat',
};

const HEX = /^#[0-9a-f]{6}$/i;
const values = (o: Record<string, unknown>) => Object.entries(o);

describe('plant weather regimes', () => {
  it('sit at the index the server uses for each scene', () => {
    expect(WEATHER_REGIMES.map((regime) => regime.id)).toEqual(
      Object.keys(ID_BY_INDEX).map((index) => ID_BY_INDEX[Number(index)]),
    );
  });

  it('all define the same settings, so blending never reads a missing value', () => {
    const shape = (r: Regime) => ({
      scene: Object.keys(r.scene).sort(),
      plant: Object.keys(r.plant).sort(),
      wind: Object.keys(r.wind).sort(),
      particles: Object.keys(r.particles).sort(),
    });
    const [first, ...rest] = WEATHER_REGIMES;
    for (const regime of rest) expect(shape(regime), regime.id).toEqual(shape(first));
  });

  it('use valid colours and finite numbers', () => {
    for (const regime of WEATHER_REGIMES) {
      for (const [key, value] of [
        ...values(regime.scene),
        ...values(regime.plant),
        ...values(regime.wind),
        ...values(regime.particles),
      ]) {
        if (
          typeof value === 'string' &&
          /color|tint|bg|fog$|sky|ground|stemColor|sheenColor|rimColor|keyColor/i.test(key)
        )
          expect(value, `${regime.id}.${key}`).toMatch(HEX);
        if (typeof value === 'number') expect(Number.isFinite(value), `${regime.id}.${key}`).toBe(true);
      }
    }
  });

  it('keep every 0-to-1 amount between 0 and 1', () => {
    const amounts = ['chlorosis', 'soot', 'dust', 'frost', 'heatBleach', 'wet', 'potWet', 'potDust'];
    for (const regime of WEATHER_REGIMES) {
      for (const key of amounts) expect(regime.plant[key] as number, `${regime.id}.${key}`).toBeGreaterThanOrEqual(0);
      for (const key of amounts) expect(regime.plant[key] as number, `${regime.id}.${key}`).toBeLessThanOrEqual(1);
    }
  });
});
