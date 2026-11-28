import { describe, expect, it } from 'vitest';
import { DEFAULT_PLACE, resolvePlace, searchPlaces } from './geo.ts';
import { stubFetch } from './testHelpers.ts';

const geoHit = (o: object) => ({ id: 1, name: 'Pune', country: 'India', latitude: 18.52, longitude: 73.85, ...o });

describe('searchPlaces ranking', () => {
  it('puts presets first, then major places, OpenStreetMap, then minor places', async () => {
    stubFetch([
      ['geocoding-api', { results: [geoHit({ id: 2, name: 'Londonderry', country: 'UK', latitude: 55, longitude: -7 }), geoHit({ id: 3, name: 'London Ontario', admin1: 'Ontario', country: 'Canada', latitude: 42.9, longitude: -81.2, population: 380000, timezone: 'America/Toronto' })] }],
      ['nominatim', [{ place_id: 9, name: 'London Colony', lat: '10.5', lon: '20.5', address: { state: 'Nowhere', country: 'Land' } }]],
    ]);
    const names = (await searchPlaces('London')).map((p) => p.name);
    expect(names).toEqual(['London', 'London Ontario, Ontario', 'London Colony, Nowhere', 'Londonderry']);
  });

  it('maps geocoder and OpenStreetMap fields', async () => {
    stubFetch([
      ['geocoding-api', { results: [geoHit({ admin1: 'Maharashtra', population: 1, timezone: 'Asia/Kolkata' })] }],
      ['nominatim', [{ place_id: 5, name: 'Pune', lat: '1.5', lon: '2.5' }, { place_id: 6, name: 'Pune Rural', lat: '3.5', lon: '4.5', address: { state: 'Pune Rural' } }]],
    ]);
    const results = await searchPlaces('pune');
    expect(results[0]).toEqual({ id: 'pune-1', name: 'Pune, Maharashtra', country: 'India', lat: 18.52, lon: 73.85, timezone: 'Asia/Kolkata' });
    expect(results[1]).toEqual({ id: 'osm-5', name: 'Pune', country: '', lat: 1.5, lon: 2.5, timezone: 'UTC' });
    expect(results[2].name).toBe('Pune Rural');
  });

  it('treats capital and admin feature codes as major places', async () => {
    stubFetch([['geocoding-api', { results: [geoHit({ id: 1, name: 'Minor', latitude: 1, longitude: 1 }), geoHit({ id: 2, name: 'Capital', feature_code: 'PPLC', latitude: 2, longitude: 2 })] }]]);
    expect((await searchPlaces('xx')).map((p) => p.name)).toEqual(['Capital', 'Minor']);
  });

  it('removes duplicates by location and by name, and caps results at 6', async () => {
    stubFetch([['geocoding-api', { results: [
      geoHit({ id: 1, name: 'A', latitude: 1, longitude: 1, population: 1 }),
      geoHit({ id: 2, name: 'B', latitude: 1.01, longitude: 1.01, population: 1 }),
      geoHit({ id: 3, name: 'A', latitude: 50, longitude: 50, population: 1 }),
      ...Array.from({ length: 7 }, (_, i) => geoHit({ id: 10 + i, name: `N${i}`, latitude: 60 + i, longitude: 10 + i, population: 1 })),
    ] }]]);
    const results = await searchPlaces('zz');
    expect(results.map((p) => p.name).slice(0, 3)).toEqual(['A', 'N0', 'N1']);
    expect(results).toHaveLength(6);
  });

  it('still returns presets when both services fail', async () => {
    globalThis.fetch = (async () => { throw new Error('offline'); }) as typeof fetch;
    expect((await searchPlaces('zurich')).map((p) => p.name)).toEqual(['Zurich']);
    expect(await searchPlaces('nowhereville')).toEqual([]);
  });

  it('ignores a non-array OpenStreetMap reply', async () => {
    stubFetch([['nominatim', { error: 'rate limited' }]]);
    expect(await searchPlaces('nowhereville')).toEqual([]);
  });
});

describe('resolvePlace names', () => {
  const gps = { mode: 'gps', latitude: 12, longitude: 77 };
  const reverse = (address: object | undefined) => stubFetch([['reverse', address ? { address } : {}]]);

  it.each([
    [{ city: 'Bengaluru', state: 'Karnataka' }, 'Bengaluru, Karnataka'],
    [{ town: 'Hosur', state: 'Hosur' }, 'Hosur'],
    [{ village: 'Tiny' }, 'Tiny'],
    [{ suburb: 'Indiranagar', state: 'Karnataka' }, 'Indiranagar, Karnataka'],
    [{ county: 'Kolar' }, 'Kolar'],
    [{ state: 'Goa' }, 'Goa'],
    [{}, 'Your location'],
    [undefined, 'Your location'],
  ])('names %j as %s', async (address, expected) => {
    reverse(address);
    expect((await resolvePlace(gps, '203.0.113.9')).name).toBe(expected);
  });

  it('falls back to a default name when the reverse lookup is down', async () => {
    globalThis.fetch = (async () => { throw new Error('offline'); }) as typeof fetch;
    expect((await resolvePlace(gps, '203.0.113.9')).name).toBe('Your location');
  });
});

describe('resolvePlace by network location', () => {
  it('uses the country when the region is missing, and UTC without a timezone', async () => {
    stubFetch([['ipwho.is', { success: true, city: 'Male', country: 'Maldives', latitude: 4.2, longitude: 73.5 }]]);
    expect(await resolvePlace({}, '203.0.113.9')).toEqual({ id: 'ip', name: 'Male, Maldives', country: 'Maldives', lat: 4.2, lon: 73.5, timezone: 'UTC' });
  });

  it('falls back to a blank country when the service omits it', async () => {
    stubFetch([['ipwho.is', { success: true, city: 'X', region: 'Y', latitude: 1, longitude: 2 }]]);
    expect((await resolvePlace({}, '203.0.113.9')).country).toBe('');
  });

  it('uses New Delhi when the lookup request fails', async () => {
    globalThis.fetch = (async () => { throw new Error('offline'); }) as typeof fetch;
    expect(await resolvePlace({ mode: 'ip' }, '203.0.113.9')).toBe(DEFAULT_PLACE);
  });
});
