import { describe, expect, it } from 'vitest';
import { DEFAULT_PLACE, resolvePlace, searchPlaces } from './geo.ts';
import { stubFetch } from '../testHelpers.ts';

describe('resolvePlace', () => {
  it('names a GPS fix from its coordinates', async () => {
    stubFetch([['nominatim.openstreetmap.org/reverse', { address: { city: 'Guwahati', state: 'Assam' } }]]);
    const place = await resolvePlace({ mode: 'gps', latitude: 26.14, longitude: 91.73 }, '203.0.113.9');
    expect(place).toMatchObject({ id: 'gps', name: 'Guwahati, Assam', lat: 26.14, lon: 91.73 });
  });

  it('ignores out-of-range GPS values and uses the network location instead', async () => {
    stubFetch([
      [
        'ipwho.is',
        {
          success: true,
          city: 'Pune',
          region: 'Maharashtra',
          country: 'India',
          latitude: 18.5,
          longitude: 73.8,
          timezone: { id: 'Asia/Kolkata' },
        },
      ],
    ]);
    const place = await resolvePlace({ mode: 'gps', latitude: 999, longitude: 0 }, '203.0.113.9');
    expect(place).toMatchObject({ id: 'ip', name: 'Pune, Maharashtra' });
  });

  it.each([
    [null, null],
    ['', ''],
    [undefined, undefined],
    ['x', 5],
  ])('does not turn %j coordinates into (0, 0): it uses the network location', async (latitude, longitude) => {
    const calls = stubFetch([
      [
        'ipwho.is',
        { success: true, city: 'Pune', region: 'Maharashtra', country: 'India', latitude: 18.5, longitude: 73.8 },
      ],
    ]);
    const place = await resolvePlace({ mode: 'gps', latitude, longitude }, '203.0.113.9');
    expect(place).toMatchObject({ id: 'ip', name: 'Pune, Maharashtra' });
    expect(calls.some((url) => url.includes('nominatim'))).toBe(false);
  });

  it('never puts an invalid IP into an outbound URL', async () => {
    const calls = stubFetch([]);
    const place = await resolvePlace({}, '../../etc/passwd');
    expect(place).toBe(DEFAULT_PLACE);
    expect(calls).toHaveLength(0);
  });

  it('falls back to New Delhi when the lookup fails', async () => {
    stubFetch([['ipwho.is', { success: false }]]);
    expect(await resolvePlace({}, '203.0.113.9')).toBe(DEFAULT_PLACE);
  });
});

describe('searchPlaces', () => {
  it('ignores queries shorter than two characters', async () => {
    expect(await searchPlaces('a')).toEqual([]);
  });

  it('finds a preset city first', async () => {
    stubFetch([]);
    const results = await searchPlaces('delhi');
    expect(results[0].name).toBe('New Delhi');
  });

  it('cuts long queries to 80 characters before they reach other services', async () => {
    const calls = stubFetch([]);
    await searchPlaces('x'.repeat(500));
    expect(calls[0]).toContain(`name=${'x'.repeat(80)}&`);
  });
});
