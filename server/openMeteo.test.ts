import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchReadings, UpstreamError } from './openMeteo.ts';
import { openMeteoFixture as fx, stubFetch } from './testHelpers.ts';

const wx = (current: object = {}, extra: object = {}) => ({ ...fx.weather, ...extra, current: { ...fx.weather.current, ...current } });
const air = (current: object = {}) => ({ current: { ...fx.air.current, ...current } });
const routes = (a: unknown = air(), w: unknown = wx()): [string, unknown][] => [['air-quality-api', a], ['api.open-meteo.com', w]];

afterEach(() => vi.useRealTimers());

describe('fetchReadings', () => {
  it('maps the two responses into readings, converting CO to mg/m3', async () => {
    stubFetch(routes());
    const r = await fetchReadings(10, 20);
    expect(r).toMatchObject({ pm25: 80, pm10: 120, no2: 30, coMg: 0.6, dust: 5, temp: 22, feelsLike: 23, humidity: 40, windSpeed: 8, precip: 0, visibilityM: 10000, observedAt: '2026-11-28T12:00' });
    expect(r.weather.label).toBeTruthy();
  });

  it('queries both services with the coordinates', async () => {
    const calls = stubFetch(routes());
    await fetchReadings(10.5, -20.25);
    expect(calls).toHaveLength(2);
    expect(calls.every((u) => u.includes('latitude=10.5&longitude=-20.25'))).toBe(true);
  });

  it('keeps 24 hours of mixing height and feels-like, and all of visibility and codes', async () => {
    stubFetch(routes());
    const r = await fetchReadings(10, 20);
    expect(r.mixingHeights).toHaveLength(24);
    expect(r.hourlyFeelsLike).toHaveLength(24);
    expect(r.hourlyVisibility).toHaveLength(48);
    expect(r.hourlyWeatherCode).toHaveLength(48);
  });

  it('applies the place UTC offset to the local hour', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-28T22:30:00Z'));
    stubFetch(routes(air(), wx({}, { utc_offset_seconds: 19800 })));
    expect((await fetchReadings(10, 20)).localHour).toBe(4);
    stubFetch(routes(air(), wx({}, { utc_offset_seconds: -36000 })));
    expect((await fetchReadings(10, 20)).localHour).toBe(12);
  });

  it('uses safe defaults for optional fields', async () => {
    stubFetch(routes(
      { current: { pm2_5: 1, pm10: 2, nitrogen_dioxide: 3, carbon_monoxide: 100 } },
      { current: { temperature_2m: 30, relative_humidity_2m: 50, wind_speed_10m: 4, precipitation: 0, weather_code: 0 } },
    ));
    const r = await fetchReadings(10, 20);
    expect(r).toMatchObject({ dust: 0, feelsLike: 30, visibilityM: null, observedAt: '', mixingHeights: [], hourlyVisibility: [], hourlyWeatherCode: [] });
  });

  it.each([
    ['pm2_5', 'air'], ['pm10', 'air'], ['nitrogen_dioxide', 'air'], ['carbon_monoxide', 'air'],
    ['temperature_2m', 'wx'], ['relative_humidity_2m', 'wx'], ['wind_speed_10m', 'wx'], ['precipitation', 'wx'],
  ])('throws UpstreamError instead of inventing a missing %s', async (key, source) => {
    const bad = { [key]: null };
    stubFetch(source === 'air' ? routes(air(bad)) : routes(air(), wx(bad)));
    await expect(fetchReadings(10, 20)).rejects.toThrow(new UpstreamError(`Open-Meteo returned no ${key}`));
  });

  it('rejects non-numeric readings and a missing current block', async () => {
    stubFetch(routes(air({ pm10: 'high' })));
    await expect(fetchReadings(10, 20)).rejects.toBeInstanceOf(UpstreamError);
    stubFetch(routes({}, wx()));
    await expect(fetchReadings(10, 20)).rejects.toBeInstanceOf(UpstreamError);
  });

  it('throws UpstreamError when a service answers with an error status', async () => {
    stubFetch([['air-quality-api', {}, 500], ['api.open-meteo.com', fx.weather]]);
    await expect(fetchReadings(10, 20)).rejects.toThrow('Open-Meteo 500');
  });
});
