import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_PLACE, resolvePlace, searchPlaces } from './geo.ts';
import { stubFetch } from '../testHelpers.ts';

const geoHit = (overrides: object) => ({
  id: 1,
  name: 'Pune',
  country: 'India',
  latitude: 18.52,
  longitude: 73.85,
  ...overrides,
});

describe('searchPlaces ranking', () => {
  it('puts presets first, then major places, then minor places, and never asks Nominatim', async () => {
    const calls = stubFetch([
      [
        'geocoding-api',
        {
          results: [
            geoHit({ id: 2, name: 'Londonderry', country: 'UK', latitude: 55, longitude: -7 }),
            geoHit({
              id: 3,
              name: 'London Ontario',
              admin1: 'Ontario',
              country: 'Canada',
              latitude: 42.9,
              longitude: -81.2,
              population: 380000,
              timezone: 'America/Toronto',
            }),
          ],
        },
      ],
      ['nominatim', [{ place_id: 9, name: 'London Colony', lat: '10.5', lon: '20.5' }]],
    ]);
    const names = (await searchPlaces('London')).map((place) => place.name);
    expect(names).toEqual(['London', 'London Ontario, Ontario', 'Londonderry']);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain('geocoding-api.open-meteo.com');
    expect(calls[0]).toContain('count=8&language=en');
  });

  it('maps geocoder fields, with an empty country and UTC when the service omits them', async () => {
    stubFetch([
      [
        'geocoding-api',
        {
          results: [
            geoHit({ admin1: 'Maharashtra', population: 1, timezone: 'Asia/Kolkata' }),
            { id: 7, name: 'Sealand', latitude: 51.9, longitude: 1.5 },
          ],
        },
      ],
    ]);
    const results = await searchPlaces('pune');
    expect(results[0]).toEqual({
      id: 'pune-1',
      name: 'Pune, Maharashtra',
      country: 'India',
      lat: 18.52,
      lon: 73.85,
      timezone: 'Asia/Kolkata',
    });
    expect(results[1]).toEqual({ id: 'sealand-7', name: 'Sealand', country: '', lat: 51.9, lon: 1.5, timezone: 'UTC' });
  });

  it('skips a malformed geocoder entry without losing the others', async () => {
    stubFetch([
      [
        'geocoding-api',
        { results: [{ id: 'x', name: 5 }, geoHit({ id: 4, name: 'Good', latitude: 3, longitude: 3 })] },
      ],
    ]);
    expect((await searchPlaces('good')).map((place) => place.name)).toEqual(['Good']);
  });

  it.each([
    [{ results: 'nope' }, 200],
    [{}, 500],
    [null, 200],
  ])('returns nothing extra when the geocoder replies %j (%i)', async (body, status) => {
    stubFetch([['geocoding-api', body, status]]);
    expect(await searchPlaces('nowhereville')).toEqual([]);
  });

  it('treats capital and admin feature codes as major places', async () => {
    stubFetch([
      [
        'geocoding-api',
        {
          results: [
            geoHit({ id: 1, name: 'Minor', latitude: 1, longitude: 1 }),
            geoHit({ id: 2, name: 'Capital', feature_code: 'PPLC', latitude: 2, longitude: 2 }),
          ],
        },
      ],
    ]);
    expect((await searchPlaces('xx')).map((place) => place.name)).toEqual(['Capital', 'Minor']);
  });

  it('removes duplicates by location and by name, and caps results at 5 (what the search box shows)', async () => {
    stubFetch([
      [
        'geocoding-api',
        {
          results: [
            geoHit({ id: 1, name: 'A', latitude: 1, longitude: 1, population: 1 }),
            geoHit({ id: 2, name: 'B', latitude: 1.01, longitude: 1.01, population: 1 }),
            geoHit({ id: 3, name: 'A', latitude: 50, longitude: 50, population: 1 }),
            ...Array.from({ length: 7 }, (_, i) =>
              geoHit({ id: 10 + i, name: `N${i}`, latitude: 60 + i, longitude: 10 + i, population: 1 }),
            ),
          ],
        },
      ],
    ]);
    const results = await searchPlaces('zz');
    expect(results.map((place) => place.name).slice(0, 3)).toEqual(['A', 'N0', 'N1']);
    expect(results).toHaveLength(5);
  });

  it('still returns presets when the geocoder fails', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new Error('offline');
    });
    expect((await searchPlaces('zurich')).map((place) => place.name)).toEqual(['Zurich']);
    expect(await searchPlaces('nowhereville')).toEqual([]);
  });
});

describe('resolvePlace names', () => {
  const gps = () => ({ mode: 'gps', latitude: 12.97, longitude: 77 });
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
    expect((await resolvePlace(gps(), '203.0.113.9')).name).toBe(expected);
  });

  it('falls back to a default name when the reverse lookup is down', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new Error('offline');
    });
    expect((await resolvePlace(gps(), '203.0.113.9')).name).toBe('Your location');
  });

  it('identifies the app to Nominatim and asks about the place rounded to 2 decimals', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ address: { city: 'Pune' } })));
    vi.stubGlobal('fetch', fetchMock);
    try {
      await resolvePlace({ mode: 'gps', latitude: 18.52043, longitude: 73.85674 }, '203.0.113.9');
      const [url, init] = fetchMock.mock.calls[0] as unknown as [string, { headers: Record<string, string> }];
      expect(url).toContain('lat=18.52&lon=73.86');
      expect(init.headers['User-Agent']).toBe('Verdair/1.0 (+https://verdair.bibek.co.in)');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('asks Nominatim once for places within the same 0.01 degrees, then answers from the cache', async () => {
    const calls = stubFetch([['reverse', { address: { city: 'Mysuru', state: 'Karnataka' } }]]);
    const first = await resolvePlace({ mode: 'gps', latitude: 12.3001, longitude: 76.6501 }, '203.0.113.9');
    const second = await resolvePlace({ mode: 'gps', latitude: 12.3049, longitude: 76.6452 }, '203.0.113.9');
    expect([first.name, second.name]).toEqual(['Mysuru, Karnataka', 'Mysuru, Karnataka']);
    expect(calls).toHaveLength(1);
  });

  it('does not cache a failed lookup, so the next try can succeed', async () => {
    const at = { mode: 'gps', latitude: 40.001, longitude: 41.001 };
    vi.stubGlobal('fetch', async () => {
      throw new Error('offline');
    });
    expect((await resolvePlace(at, '203.0.113.9')).name).toBe('Your location');
    stubFetch([['reverse', { address: { city: 'Erzurum' } }]]);
    expect((await resolvePlace(at, '203.0.113.9')).name).toBe('Erzurum');
  });

  it('treats an error status or a reply of the wrong shape as a failed lookup', async () => {
    stubFetch([['reverse', { address: 'Pune' }]]);
    expect((await resolvePlace(gps(), '203.0.113.9')).name).toBe('Your location');
    stubFetch([['reverse', { address: { city: 'Pune' } }, 429]]);
    expect((await resolvePlace(gps(), '203.0.113.9')).name).toBe('Your location');
  });
});

describe('resolvePlace by network location', () => {
  it('uses the country when the region is missing, and UTC without a timezone', async () => {
    stubFetch([['ipwho.is', { success: true, city: 'Male', country: 'Maldives', latitude: 4.2, longitude: 73.5 }]]);
    expect(await resolvePlace({}, '203.0.113.9')).toEqual({
      id: 'ip',
      name: 'Male, Maldives',
      country: 'Maldives',
      lat: 4.2,
      lon: 73.5,
      timezone: 'UTC',
    });
  });

  it('never writes "undefined" when the service has no city', async () => {
    stubFetch([['ipwho.is', { success: true, region: 'Bagmati', country: 'Nepal', latitude: 27.7, longitude: 85.3 }]]);
    expect((await resolvePlace({}, '203.0.113.9')).name).toBe('Bagmati');
    stubFetch([['ipwho.is', { success: true, country: 'Nepal', latitude: 27.7, longitude: 85.3 }]]);
    expect((await resolvePlace({}, '203.0.113.9')).name).toBe('Nepal');
    stubFetch([['ipwho.is', { success: true, latitude: 27.7, longitude: 85.3 }]]);
    expect((await resolvePlace({}, '203.0.113.9')).name).toBe('Your location');
  });

  it('falls back to New Delhi for an error status or a reply without coordinates', async () => {
    stubFetch([['ipwho.is', { success: true, city: 'X', latitude: 1, longitude: 2 }, 503]]);
    expect(await resolvePlace({}, '203.0.113.9')).toBe(DEFAULT_PLACE);
    stubFetch([['ipwho.is', { success: true, city: 'X', latitude: 'north', longitude: 2 }]]);
    expect(await resolvePlace({}, '203.0.113.9')).toBe(DEFAULT_PLACE);
  });

  it('falls back to a blank country when the service omits it', async () => {
    stubFetch([['ipwho.is', { success: true, city: 'X', region: 'Y', latitude: 1, longitude: 2 }]]);
    expect((await resolvePlace({}, '203.0.113.9')).country).toBe('');
  });

  it('uses New Delhi when the lookup request fails', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new Error('offline');
    });
    expect(await resolvePlace({ mode: 'ip' }, '203.0.113.9')).toBe(DEFAULT_PLACE);
  });
});
