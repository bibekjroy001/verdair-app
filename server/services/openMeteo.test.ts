import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchReadings, UpstreamError } from './openMeteo.ts';
import { openMeteoFixture as fx, stubFetch } from '../testHelpers.ts';

const wx = (current: object = {}, extra: object = {}) => ({
  ...fx.weather,
  ...extra,
  current: { ...fx.weather.current, ...current },
});
const air = (current: object = {}) => ({ current: { ...fx.air.current, ...current } });
const routes = (airReply: unknown = air(), weatherReply: unknown = wx()): [string, unknown][] => [
  ['air-quality-api', airReply],
  ['api.open-meteo.com', weatherReply],
];

afterEach(() => vi.useRealTimers());

describe('fetchReadings', () => {
  it('maps the two responses into readings, converting CO to mg/m3', async () => {
    stubFetch(routes());
    const readings = await fetchReadings(10, 20);
    expect(readings).toMatchObject({
      pm25: 80,
      pm10: 120,
      no2: 30,
      coMg: 0.6,
      dust: 5,
      temp: 22,
      feelsLike: 23,
      humidity: 40,
      windSpeed: 8,
      precip: 0,
      visibilityM: 10000,
      observedAt: '2026-11-28T08:00',
    });
    expect(readings.weather).toMatchObject({ label: 'Mostly clear' }); // weather code 1
  });

  it('queries both services with the coordinates', async () => {
    const calls = stubFetch(routes());
    await fetchReadings(10.5, -20.25);
    expect(calls).toHaveLength(2);
    expect(calls.every((url) => url.includes('latitude=10.5&longitude=-20.25'))).toBe(true);
  });

  it('keeps 24 hours of mixing height and feels-like, and all of visibility and codes', async () => {
    stubFetch(routes());
    const readings = await fetchReadings(10, 20);
    expect(readings.mixingHeights).toHaveLength(24);
    expect(readings.hourlyFeelsLike).toHaveLength(24);
    expect(readings.hourlyVisibility).toHaveLength(48);
    expect(readings.hourlyWeatherCode).toHaveLength(48);
  });

  it.each([
    ['New Delhi, 23:45 IST', '2026-11-29T23:45', 23],
    ['Kathmandu, 00:11 NPT', '2026-11-29T00:11', 0],
    ['Adelaide, 04:50 ACDT', '2026-11-29T04:50', 4],
    ["St John's, 09:59 NST", '2026-11-29T09:59', 9],
  ])("reads the local hour from the place's own clock: %s", async (_place, time, hour) => {
    stubFetch(routes(air(), wx({ time })));
    expect((await fetchReadings(10, 20)).localHour).toBe(hour);
  });

  it('without a local time, applies the exact UTC offset instead of rounding it to whole hours', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-28T19:20:00Z'));
    const bare = (offset: number) =>
      routes(air(), { current: { ...fx.weather.current, time: undefined }, utc_offset_seconds: offset });
    stubFetch(bare(34200)); // Adelaide, UTC+9:30: 04:50, which rounding the offset up would call hour 5
    expect((await fetchReadings(10, 20)).localHour).toBe(4);
    stubFetch(bare(-36000));
    expect((await fetchReadings(10, 20)).localHour).toBe(9);
    stubFetch(routes(air(), { current: { ...fx.weather.current, time: undefined } }));
    expect((await fetchReadings(10, 20)).localHour).toBe(19);
  });

  describe('when the hourly arrays start on an earlier date than the current time', () => {
    const times = (firstDay: number) =>
      Array.from(
        { length: 48 },
        (_, i) => `2026-11-${firstDay + Math.floor(i / 24)}T${String(i % 24).padStart(2, '0')}:00`,
      );
    const ramp = Array.from({ length: 48 }, (_, i) => i);
    const hourly = (firstDay: number) => ({
      time: times(firstDay),
      boundary_layer_height: ramp,
      apparent_temperature: ramp,
      visibility: ramp,
      weather_code: ramp,
    });

    it('indexes hour 0 at the local midnight of the current date, not at the first array entry', async () => {
      stubFetch(routes(air(), wx({ time: '2026-11-29T00:11' }, { hourly: hourly(28) })));
      const readings = await fetchReadings(10, 20);
      expect(readings.mixingHeights).toEqual(ramp.slice(24, 48));
      expect(readings.hourlyFeelsLike).toEqual(ramp.slice(24, 48));
      expect(readings.hourlyVisibility).toEqual(ramp.slice(24));
      expect(readings.hourlyWeatherCode).toEqual(ramp.slice(24));
    });

    it('leaves the arrays alone when they already start today, or when today is not in them', async () => {
      stubFetch(routes(air(), wx({ time: '2026-11-28T08:00' }, { hourly: hourly(28) })));
      expect((await fetchReadings(10, 20)).mixingHeights).toEqual(ramp.slice(0, 24));
      stubFetch(routes(air(), wx({ time: '2026-12-15T08:00' }, { hourly: hourly(28) })));
      expect((await fetchReadings(10, 20)).mixingHeights).toEqual(ramp.slice(0, 24));
    });
  });

  it('uses safe defaults for optional fields', async () => {
    stubFetch(
      routes(
        { current: { pm2_5: 1, pm10: 2, nitrogen_dioxide: 3, carbon_monoxide: 100 } },
        {
          current: {
            temperature_2m: 30,
            relative_humidity_2m: 50,
            wind_speed_10m: 4,
            precipitation: 0,
            weather_code: 0,
          },
        },
      ),
    );
    const readings = await fetchReadings(10, 20);
    expect(readings).toMatchObject({
      dust: 0,
      feelsLike: 30,
      visibilityM: null,
      observedAt: '',
      mixingHeights: [],
      hourlyVisibility: [],
      hourlyWeatherCode: [],
    });
  });

  it.each([
    ['pm2_5', 'air'],
    ['pm10', 'air'],
    ['nitrogen_dioxide', 'air'],
    ['carbon_monoxide', 'air'],
    ['temperature_2m', 'wx'],
    ['relative_humidity_2m', 'wx'],
    ['wind_speed_10m', 'wx'],
    ['precipitation', 'wx'],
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
    stubFetch([
      ['air-quality-api', {}, 500],
      ['api.open-meteo.com', fx.weather],
    ]);
    await expect(fetchReadings(10, 20)).rejects.toThrow('Open-Meteo 500');
  });

  it('throws UpstreamError when the body is not the expected shape', async () => {
    stubFetch(routes(air(), { ...wx(), hourly: { visibility: 'bad' } }));
    await expect(fetchReadings(10, 20)).rejects.toThrow('Open-Meteo returned malformed data');
  });
});
