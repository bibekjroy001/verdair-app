import { describe, expect, it } from 'vitest';
import { fetchTelemetry, UpstreamError } from './telemetry.ts';
import { openMeteoFixture, stubFetch } from '../testHelpers.ts';

const withCurrent = (air: object, weather: object) =>
  [
    ['air-quality-api', { current: { ...openMeteoFixture.air.current, ...air } }],
    [
      'api.open-meteo.com',
      { ...openMeteoFixture.weather, current: { ...openMeteoFixture.weather.current, ...weather } },
    ],
  ] as [string, unknown][];

describe('fetchTelemetry', () => {
  it('turns Open-Meteo readings into an AQI, a plant scene and advice', async () => {
    stubFetch(withCurrent({}, {}));
    const telemetry = await fetchTelemetry(30.01, 70.01, false);
    // PM2.5 80 is in the 61-90 band: 101 + 19 * 99 / 29 = 165.9, so 166. PM10 (114), NO2 (38) and CO (30) are lower.
    expect(telemetry.cpcbAqi).toBe(166);
    expect(telemetry.atmosphere).toMatchObject({
      temp: 22,
      localHour: 8,
      condition: 'Mostly clear',
      observedAt: '2026-11-28T08:00',
    });
    // 08:00 has a 200 m layer on a 1500 m day (13%), so the air is trapped, and 166 is above 150, so it reads as haze.
    expect(telemetry.isTrap).toBe(true);
    expect(telemetry.plantState).toMatchObject({
      regimeName: 'Smoky Haze',
      regimeIndex: 3,
      actionPill: 'Run air purifier',
    });
    expect(telemetry.recommendations.routine).toMatchObject({
      headline: 'Moderate air: take it easy outside',
      worstWindowLabel: 'Now',
      safeWindowLabel: 'No clean window today',
    });
    expect(telemetry.insightSource).toBe('rules');
  });

  it('shares one cache entry between points within about a kilometre', async () => {
    const calls = stubFetch(withCurrent({}, {}));
    await fetchTelemetry(31.001, 71.001, false);
    await fetchTelemetry(31.004, 71.004, false);
    expect(calls).toHaveLength(2);
  });

  it('fetches again for a point more than a kilometre away', async () => {
    const calls = stubFetch(withCurrent({}, {}));
    await fetchTelemetry(31.0, 71.0, false);
    await fetchTelemetry(31.02, 71.0, false);
    expect(calls).toHaveLength(4);
  });

  it('rounds coordinates before they reach the weather service', async () => {
    const calls = stubFetch(withCurrent({}, {}));
    await fetchTelemetry(32.123456, 72.987654, false);
    expect(calls[0]).toContain('latitude=32.12&longitude=72.99');
  });

  it('refuses to invent readings when a pollutant is missing', async () => {
    stubFetch([
      ['air-quality-api', { current: { pm10: 50 } }],
      ['api.open-meteo.com', openMeteoFixture.weather],
    ]);
    await expect(fetchTelemetry(30.01, 70.01, false)).rejects.toBeInstanceOf(UpstreamError);
  });

  it('refuses to invent readings when the service errors', async () => {
    stubFetch([
      ['air-quality-api', {}, 503],
      ['api.open-meteo.com', openMeteoFixture.weather],
    ]);
    await expect(fetchTelemetry(30.01, 70.01, false)).rejects.toBeInstanceOf(UpstreamError);
  });

  it('switches to heat advice when it is dangerously hot and the air is clean', async () => {
    stubFetch(
      withCurrent(
        { pm2_5: 8, pm10: 20, nitrogen_dioxide: 5, carbon_monoxide: 200 },
        { temperature_2m: 44, apparent_temperature: 46 },
      ),
    );
    const telemetry = await fetchTelemetry(30.01, 70.01, false);
    expect(telemetry.recommendations.routine.headline).toMatch(/Extreme heat/);
    // PM2.5 8 -> 13, PM10 20 -> 20, NO2 5 -> 6, CO 0.2 mg/m3 -> 10: the AQI is the largest of them.
    expect(telemetry.cpcbAqi).toBe(20);
  });

  it('keeps clean air and mild weather calm', async () => {
    stubFetch(withCurrent({ pm2_5: 5, pm10: 15, nitrogen_dioxide: 5, carbon_monoxide: 200 }, {}));
    const telemetry = await fetchTelemetry(30.01, 70.01, false);
    // PM2.5 5 -> 8, PM10 15 -> 15: PM10 is the largest.
    expect(telemetry.cpcbAqi).toBe(15);
    expect(telemetry.recommendations.routine.headline).not.toMatch(/Extreme heat/);
  });
});

describe('rules that flip at an exact AQI', () => {
  // NO2 sits in the 81-180 band at one index point per ug/m3 (index = no2 + 20), so it sets the AQI exactly; the other pollutants stay low.
  const quietAir = (no2: number) => ({ pm2_5: 10, pm10: 20, nitrogen_dioxide: no2, carbon_monoxide: 200 });
  const AT_8AM = '2026-11-28T08:00';
  const AT_1PM = '2026-11-28T13:00';

  it.each([
    [80, 100, false],
    [81, 101, true],
  ])(
    'at 08:00 the layer is shallow: NO2 %d gives AQI %d, and the air counts as trapped: %s',
    async (no2, aqi, trapped) => {
      stubFetch(withCurrent(quietAir(no2), { time: AT_8AM }));
      const telemetry = await fetchTelemetry(30.01, 70.01, false);
      expect([telemetry.cpcbAqi, telemetry.isTrap]).toEqual([aqi, trapped]);
    },
  );

  it.each([
    [130, 150, true],
    [131, 151, false],
  ])(
    'at 13:00 the layer is deep: NO2 %d gives AQI %d, and it is a clean midday window: %s',
    async (no2, aqi, solar) => {
      stubFetch(withCurrent(quietAir(no2), { time: AT_1PM }));
      const telemetry = await fetchTelemetry(30.01, 70.01, false);
      expect([telemetry.cpcbAqi, telemetry.isSolarWindow, telemetry.isTrap]).toEqual([aqi, solar, false]);
    },
  );

  it.each([
    [29.9, true],
    [30, false],
    [5.1, true],
    [5, false],
  ])('at 13:00 with clean air, %s C is a window day: %s', async (temp, solar) => {
    stubFetch(withCurrent(quietAir(30), { time: AT_1PM, temperature_2m: temp, apparent_temperature: temp }));
    expect((await fetchTelemetry(30.01, 70.01, false)).isSolarWindow).toBe(solar);
  });

  it('never calls a shallow-layer hour with clean air trapped', async () => {
    stubFetch(withCurrent(quietAir(30), { time: AT_8AM }));
    expect((await fetchTelemetry(30.01, 70.01, false)).isTrap).toBe(false);
  });
});
