import { describe, expect, it } from 'vitest';
import { chooseRegime, plantStateFor, REGIME, type RegimeInput } from './plantRegime.ts';

const base: RegimeInput = {
  aqi: 40,
  pm25: 10,
  temp: 22,
  feelsLike: 22,
  precip: 0,
  dust: 5,
  visibilityM: 20000,
  kind: 'clear',
  isTrap: false,
  localHour: 12,
};
const pick = (o: Partial<RegimeInput>) => chooseRegime({ ...base, ...o });

describe('chooseRegime', () => {
  it('shows each real condition', () => {
    expect(pick({})).toBe(REGIME.CLEAR);
    expect(pick({ kind: 'rain', precip: 0.3 })).toBe(REGIME.RAIN);
    expect(pick({ precip: 0.2 })).toBe(REGIME.RAIN);
    expect(pick({ kind: 'fog', visibilityM: 300 })).toBe(REGIME.FOG);
    expect(pick({ visibilityM: 500 })).toBe(REGIME.FOG);
    expect(pick({ temp: 38, feelsLike: 38 })).toBe(REGIME.HEAT);
    expect(pick({ temp: 33, feelsLike: 40 })).toBe(REGIME.HEAT);
    expect(pick({ dust: 200 })).toBe(REGIME.DUST);
    expect(pick({ temp: -6 })).toBe(REGIME.FROST);
    expect(pick({ kind: 'snow', temp: 2 })).toBe(REGIME.FROST);
    expect(pick({ aqi: 300, pm25: 150 })).toBe(REGIME.SMOG);
    expect(pick({ aqi: 170, pm25: 70 })).toBe(REGIME.HAZE);
  });
  it('lets smog win over rain and over fog, so rain never hides severe smog (Jakarta AQI 332)', () => {
    expect(pick({ aqi: 332, pm25: 160, kind: 'rain', precip: 1.2 })).toBe(REGIME.SMOG);
    expect(pick({ aqi: 300, kind: 'storm' })).toBe(REGIME.SMOG);
    expect(pick({ aqi: 300, kind: 'fog' })).toBe(REGIME.SMOG);
  });
  it('shows trapped smog above AQI 180 even in rain, but rain wins below it', () => {
    expect(pick({ aqi: 190, isTrap: true, kind: 'rain' })).toBe(REGIME.SMOG);
    expect(pick({ aqi: 170, isTrap: true, kind: 'rain' })).toBe(REGIME.RAIN);
  });
  it('keeps frost and dust ahead of smog', () => {
    expect(pick({ aqi: 332, temp: -2 })).toBe(REGIME.FROST);
    expect(pick({ aqi: 332, dust: 200 })).toBe(REGIME.DUST);
  });
});

describe('chooseRegime exact edges', () => {
  const R = REGIME;
  it.each([
    ['frost at 1 C', { temp: 1 }, R.FROST],
    ['no frost at 1.1 C', { temp: 1.1 }, R.CLEAR],
    ['dust at 120', { dust: 120 }, R.DUST],
    ['no dust at 119.9', { dust: 119.9 }, R.CLEAR],
    ['fog below 1000 m', { visibilityM: 999 }, R.FOG],
    ['no fog at 1000 m', { visibilityM: 1000 }, R.CLEAR],
    ['no fog when visibility is unknown', { visibilityM: null }, R.CLEAR],
    ['rain from 0.1 mm', { precip: 0.1 }, R.RAIN],
    ['no rain at 0.09 mm', { precip: 0.09 }, R.CLEAR],
    ['heat at 35 C', { temp: 35 }, R.HEAT],
    ['no heat at 34.9 C', { temp: 34.9 }, R.CLEAR],
    ['heat when it feels like 38', { feelsLike: 38 }, R.HEAT],
    ['no heat when it feels like 37.9', { feelsLike: 37.9 }, R.CLEAR],
    ['not smog at AQI 250', { aqi: 250 }, R.HAZE],
    ['smog above AQI 250', { aqi: 251 }, R.SMOG],
    ['trapped air at AQI 180 is only haze', { aqi: 180, isTrap: true }, R.HAZE],
    ['trapped air above AQI 180 is smog', { aqi: 181, isTrap: true }, R.SMOG],
    ['untrapped AQI 181 is only haze', { aqi: 181 }, R.HAZE],
    ['clear at AQI 150', { aqi: 150 }, R.CLEAR],
    ['haze above AQI 150', { aqi: 151 }, R.HAZE],
    ['clear at PM2.5 90', { pm25: 90 }, R.CLEAR],
    ['haze above PM2.5 90', { pm25: 91 }, R.HAZE],
    ['haze when the air is trapped, even if clean', { isTrap: true }, R.HAZE],
    ['snow is frost at any temperature', { kind: 'snow', temp: 20 }, R.FROST],
    ['storm is rain', { kind: 'storm' }, R.RAIN],
    ['fog weather is fog with good visibility', { kind: 'fog' }, R.FOG],
  ] as [string, Partial<RegimeInput>, number][])('%s', (_name, input, expected) => {
    expect(pick(input)).toBe(expected);
  });
});

describe('plantStateFor', () => {
  it('does not claim rain cleaned polluted air', () => {
    expect(plantStateFor(REGIME.RAIN, { aqi: 160, localHour: 12 }).sentence).toMatch(/still polluted/);
    expect(plantStateFor(REGIME.RAIN, { aqi: 20, localHour: 12 }).sentence).toMatch(/washing/);
  });
  it('only says "Open a window" when the air is fine and the weather is mild', () => {
    const pill = (aqi: number, temp?: number) => plantStateFor(REGIME.CLEAR, { aqi, localHour: 12, temp }).actionPill;
    expect(pill(40, 22)).toBe('Open a window');
    expect(pill(40)).toBe('Open a window');
    expect(pill(100, 22)).toBe('Open a window');
    expect(pill(101, 22)).toBe('Keep outings short');
    expect(pill(40, 5)).toBe('Dress for the weather');
    expect(pill(40, -11)).toBe('Dress for the weather');
    expect(pill(40, 30)).toBe('Dress for the weather');
    expect(pill(40, 29)).toBe('Open a window');
  });
  it('does not call air above fine clean', () => {
    expect(plantStateFor(REGIME.CLEAR, { aqi: 121, localHour: 12, temp: 22 }).sentence).not.toMatch(/clean/);
    expect(plantStateFor(REGIME.CLEAR, { aqi: 40, localHour: 12, temp: 22 }).sentence).toMatch(/clean/);
    expect(plantStateFor(REGIME.CLEAR, { aqi: 40, localHour: 23, temp: 22 }).sentence).toMatch(/night air is clean/);
  });
  it('writes what each scene says, and only warns about pollution when there is some', () => {
    const say = (regime: number, aqi: number, localHour = 12) => plantStateFor(regime, { aqi, localHour, temp: 10 });
    expect(say(REGIME.FROST, 40, 23).sentence).toMatch(/night air/);
    expect(say(REGIME.FROST, 40).sentence).toMatch(/frosted/);
    expect(say(REGIME.FOG, 150).sentence).toMatch(/polluted too/);
    expect(say(REGIME.FOG, 40).sentence).toMatch(/Thick fog/);
    expect(say(REGIME.FOG, 150).actionPill).toBe('Keep windows shut');
    expect(say(REGIME.FOG, 40).actionPill).toBe('Take it slow');
    expect(say(REGIME.RAIN, 150).actionPill).toBe('Keep windows shut');
    expect(say(REGIME.RAIN, 40).actionPill).toBe('Enjoy fresh air');
  });
  it('falls back to the clear scene for an unknown scene number', () => {
    expect(plantStateFor(99, { aqi: 40, localHour: 12 }).regimeIndex).toBe(REGIME.CLEAR);
  });
  it('returns the regime index it was asked for', () => {
    for (const r of Object.values(REGIME)) expect(plantStateFor(r, { aqi: 50, localHour: 12 }).regimeIndex).toBe(r);
  });
});
