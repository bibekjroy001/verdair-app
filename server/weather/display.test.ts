import { describe, expect, it } from 'vitest';
import { getRoutineAdvice } from '../../shared/advice/airQualityAdvice.ts';
import { getCpcbCategory } from '../../shared/air/cpcbAqi.ts';
import { buildDisplay, type DisplaySource } from './display.ts';
import { livePayload } from '../../src/testing/fixtures.ts';

const source = (over: Partial<DisplaySource> = {}): DisplaySource => ({ ...livePayload(), ...over });
const at = (observedAt: string, over: Partial<DisplaySource['atmosphere']> = {}) => ({
  ...livePayload().atmosphere,
  observedAt,
  ...over,
});

const ADVISORY_FOR_MODERATE = getCpcbCategory(120).healthAdvisory;

describe('buildDisplay', () => {
  it('labels the air, picks the main pollutant and writes the health sentence', () => {
    const display = buildDisplay(source(), 28.61, 77.21);
    expect(display.headline).toEqual({ label: 'Moderate', tone: 'ok' });
    expect(display.mainPollutant).toBe('PM2.5');
    expect(display.advisory).toBe(ADVISORY_FOR_MODERATE);
  });

  it('leads with extreme heat while the air itself is not worse', () => {
    const display = buildDisplay(
      source({ cpcbAqi: 60, atmosphere: at('2026-06-10T14:00', { temp: 44, feelsLike: 46 }) }),
      28.61,
      77.21,
    );
    expect(display.headline.label).toBe('Extreme heat');
    expect(display.advisory).toMatch(/heat is dangerous/);
  });

  it('builds the hourly forecast with its bars, legend and winter note in winter', () => {
    const display = buildDisplay(source({ atmosphere: at('2026-11-28T10:00') }), 28.61, 77.21);
    expect(display.forecast?.bars).toHaveLength(24);
    expect(display.forecast?.legend.good).toBe('Best hours');
    expect(display.forecast?.winterNote).toMatch(/Winter smog season/);
  });

  it('uses one word for the air in the headline, the routine advice and the forecast (Lahore, AQI 332)', () => {
    const routine = getRoutineAdvice({ aqi: 332 });
    const display = buildDisplay(source({ cpcbAqi: 332 }), 31.55, 74.34);
    expect(display.headline).toEqual({ label: 'Very unhealthy', tone: 'severe' });
    expect(routine.headline).toMatch(/^Very unhealthy air/);
    expect(display.forecast?.summary).toMatch(/^Very unhealthy air/);
    expect(display.forecast?.legend.good).toBe('Least bad hours');
    expect(display.forecast?.bars.map((bar) => bar.label).join('|')).not.toMatch(/open windows/i);
  });

  it('never suggests opening windows in the forecast when the AQI is above fine', () => {
    const display = buildDisplay(source({ cpcbAqi: 121 }), 24.71, 46.68);
    expect(display.forecast?.bars.map((bar) => bar.label).join('|')).not.toMatch(/open windows/i);
    expect(display.forecast?.bars[12].label).toBe('Best hours for a short outing');
  });

  it('has no winter note in summer, in the tropics or when the air is fine', () => {
    expect(buildDisplay(source({ atmosphere: at('2026-07-10T10:00') }), 28.61, 77.21).forecast?.winterNote).toBeNull();
    expect(buildDisplay(source({ atmosphere: at('2026-11-28T10:00') }), 5, 77.21).forecast?.winterNote).toBeNull();
    expect(
      buildDisplay(source({ cpcbAqi: 60, atmosphere: at('2026-11-28T10:00') }), 28.61, 77.21).forecast?.winterNote,
    ).toBeNull();
  });

  it('has no forecast without mixing heights', () => {
    expect(buildDisplay(source({ mixingHeights: [] }), 28.61, 77.21).forecast).toBeNull();
  });

  it('reads the month at the place and falls back to the clock when the time is missing', () => {
    const noTime = { ...livePayload().atmosphere, observedAt: undefined };
    expect(() => buildDisplay(source({ atmosphere: noTime }), 28.61, 77.21)).not.toThrow();
  });

  it('writes the three detail cards, switching the heating tip with the season', () => {
    const winter = buildDisplay(source({ atmosphere: at('2026-12-01T10:00') }), 28.61, 77.21).cards;
    expect(winter.map((card) => card.title)).toEqual([
      'Clean the air at home',
      'What a good mask blocks',
      'Small choices, real impact',
    ]);
    expect(winter[0].text).toMatch(/in about 20 minutes/);
    expect(winter[1].highlight?.value).toBe('300');
    expect(winter[2].bullets?.join(' ')).toMatch(/Stay warm without smoke/);
    const summer = buildDisplay(source({ atmosphere: at('2026-07-01T10:00') }), 28.61, 77.21).cards;
    expect(summer[2].bullets?.join(' ')).toMatch(/Never burn leaves/);
  });
});
