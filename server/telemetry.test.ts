import { describe, expect, it } from 'vitest';
import { fetchTelemetry, UpstreamError } from './telemetry.ts';
import { openMeteoFixture, stubFetch } from './testHelpers.ts';

const withCurrent = (air: object, weather: object) => [
  ['air-quality-api', { current: { ...openMeteoFixture.air.current, ...air } }],
  ['api.open-meteo.com', { ...openMeteoFixture.weather, current: { ...openMeteoFixture.weather.current, ...weather } }],
] as [string, unknown][];

describe('fetchTelemetry', () => {
  it('turns Open-Meteo readings into an AQI, a plant scene and advice', async () => {
    stubFetch(withCurrent({}, {}));
    const t = await fetchTelemetry(30.01, 70.01, false);
    expect(t.cpcbAqi).toBeGreaterThan(100);
    expect(t.atmosphere.temp).toBe(22);
    expect(t.plantState.regimeName).toBeTruthy();
    expect(t.recommendations.routine.headline).toBeTruthy();
    expect(t.insightSource).toBe('rules');
  });

  it('shares one cache entry between points within about a kilometre', async () => {
    const calls = stubFetch(withCurrent({}, {}));
    await fetchTelemetry(31.001, 71.001, false);
    await fetchTelemetry(31.004, 71.004, false);
    expect(calls).toHaveLength(2);
  });

  it('rounds coordinates before they reach the weather service', async () => {
    const calls = stubFetch(withCurrent({}, {}));
    await fetchTelemetry(32.123456, 72.987654, false);
    expect(calls[0]).toContain('latitude=32.12&longitude=72.99');
  });

  it('refuses to invent readings when a pollutant is missing', async () => {
    stubFetch([['air-quality-api', { current: { pm10: 50 } }], ['api.open-meteo.com', openMeteoFixture.weather]]);
    await expect(fetchTelemetry(33.01, 73.01, false)).rejects.toBeInstanceOf(UpstreamError);
  });

  it('refuses to invent readings when the service errors', async () => {
    stubFetch([['air-quality-api', {}, 503], ['api.open-meteo.com', openMeteoFixture.weather]]);
    await expect(fetchTelemetry(34.01, 74.01, false)).rejects.toBeInstanceOf(UpstreamError);
  });

  it('switches to heat advice when it is dangerously hot and the air is clean', async () => {
    stubFetch(withCurrent({ pm2_5: 8, pm10: 20, nitrogen_dioxide: 5, carbon_monoxide: 200 }, { temperature_2m: 44, apparent_temperature: 46 }));
    const t = await fetchTelemetry(-21.18, 119.74, false);
    expect(t.recommendations.routine.headline).toMatch(/Extreme heat/);
    expect(t.cpcbAqi).toBeLessThanOrEqual(100);
  });

  it('keeps clean air and mild weather calm', async () => {
    stubFetch(withCurrent({ pm2_5: 5, pm10: 15, nitrogen_dioxide: 5, carbon_monoxide: 200 }, {}));
    const t = await fetchTelemetry(21.31, -157.86, false);
    expect(t.cpcbAqi).toBeLessThanOrEqual(50);
    expect(t.recommendations.routine.headline).not.toMatch(/Extreme heat/);
  });
});
