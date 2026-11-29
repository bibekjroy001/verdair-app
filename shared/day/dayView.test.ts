import { describe, expect, it } from 'vitest';
import { hasColdNights, isHeatHeadline, pickForecast } from './dayView.ts';
import { livePayload } from '../../src/testing/fixtures.ts';

const withAtmosphere = (over: Record<string, unknown>, rest: Parameters<typeof livePayload>[0] = {}) => {
  const base = livePayload(rest);
  return { ...base, atmosphere: { ...base.atmosphere, ...over } };
};

describe('pickForecast', () => {
  it('shows when the air mixes and clears on an ordinary day', () => {
    expect(pickForecast(livePayload(), 120)).not.toBeNull();
  });

  it('gives no forecast when there is no mixing data', () => {
    expect(pickForecast(livePayload({ mixingHeights: [] }), 120)).toBeNull();
  });

  it('lets extreme heat take over the forecast, using the feels-like readings', () => {
    const hourly = Array.from({ length: 24 }, (_, h) => 30 + h / 2);
    const heat = withAtmosphere({ temp: 44, feelsLike: 46 }, { hourlyFeelsLike: hourly });
    expect(pickForecast(heat, 120)).not.toBe(pickForecast(livePayload(), 120));
    expect(pickForecast(heat, 120)).not.toBeNull();
  });

  it('falls back to the mixing forecast when extreme heat has no hourly data', () => {
    expect(pickForecast(withAtmosphere({ temp: 44, feelsLike: 46 }), 120)).not.toBeNull();
  });
});

describe('hasColdNights', () => {
  it('assumes cold nights when there is no hourly data', () => {
    expect(hasColdNights(livePayload())).toBe(true);
    expect(hasColdNights(livePayload({ hourlyFeelsLike: [null, null] }))).toBe(true);
  });

  it('is true at the 15 °C limit and false when every hour is warmer', () => {
    expect(hasColdNights(livePayload({ hourlyFeelsLike: [22, 15, 28] }))).toBe(true);
    expect(hasColdNights(livePayload({ hourlyFeelsLike: [22, 15.1, 28] }))).toBe(false);
  });

  it('ignores missing hours', () => {
    expect(hasColdNights(livePayload({ hourlyFeelsLike: [null, 30, null] }))).toBe(false);
  });
});

describe('isHeatHeadline', () => {
  it('leads with heat only while the air is not the bigger danger', () => {
    const hot = withAtmosphere({ temp: 44, feelsLike: 46 });
    expect(isHeatHeadline(hot, 150)).toBe(true);
    expect(isHeatHeadline(hot, 151)).toBe(false);
  });

  it('is false in mild weather, and uses temperature when feels-like is missing', () => {
    expect(isHeatHeadline(livePayload(), 50)).toBe(false);
    expect(isHeatHeadline(withAtmosphere({ temp: 45, feelsLike: undefined }), 50)).toBe(true);
  });
});
