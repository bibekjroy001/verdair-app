import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FALLBACK_PLACE, gpsPlace, ipPlace } from './locate.ts';
import { jsonResponse } from '../testing/fixtures.ts';

let fetchMock: ReturnType<typeof vi.fn>;

const geolocation = (impl: (ok: (p: GeolocationPosition) => void, fail: () => void) => void) =>
  Object.defineProperty(navigator, 'geolocation', { value: { getCurrentPosition: impl }, configurable: true });
const position = (latitude: number, longitude: number) => ({ coords: { latitude, longitude } }) as GeolocationPosition;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => Reflect.deleteProperty(navigator, 'geolocation'));

describe('ipPlace', () => {
  it('returns the place the server guesses from the network address', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ location: { name: 'Jaipur', lat: 26.9, lon: 75.8 } }));
    expect(await ipPlace()).toEqual({ name: 'Jaipur', lat: 26.9, lon: 75.8, source: 'ip' });
  });

  it.each([
    ['a server error', () => jsonResponse({ error: 'x' }, 500)],
    ['a reply with no location', () => jsonResponse({})],
    ['a location without coordinates', () => jsonResponse({ location: { name: 'Nowhere' } })],
  ])('returns null for %s', async (_, reply) => {
    fetchMock.mockResolvedValue(reply());
    expect(await ipPlace()).toBeNull();
  });

  it('returns null when the network is down', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    expect(await ipPlace()).toBeNull();
  });
});

describe('gpsPlace', () => {
  it('is null when the browser has no geolocation', async () => {
    expect(await gpsPlace()).toBeNull();
  });

  it('is null when the person says no', async () => {
    geolocation((_, fail) => fail());
    expect(await gpsPlace()).toBeNull();
  });

  it('rounds coordinates to about 1 km and names the place', async () => {
    geolocation((ok) => ok(position(18.523456, 73.861234)));
    fetchMock.mockResolvedValue(jsonResponse({ location: { name: 'Pune', lat: 18.52, lon: 73.86 } }));
    expect(await gpsPlace()).toEqual({ name: 'Pune', lat: 18.52, lon: 73.86, source: 'gps' });
    expect(JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body))).toEqual({
      mode: 'gps',
      latitude: 18.52,
      longitude: 73.86,
    });
  });

  it('still returns the position, with a generic name, when naming it fails', async () => {
    geolocation((ok) => ok(position(18.523456, 73.861234)));
    fetchMock.mockRejectedValue(new Error('offline'));
    expect(await gpsPlace()).toEqual({ name: 'Your location', lat: 18.52, lon: 73.86, source: 'gps' });
  });
});

describe('FALLBACK_PLACE', () => {
  it('is New Delhi', () => {
    expect(FALLBACK_PLACE).toMatchObject({ name: 'New Delhi', lat: 28.6139, lon: 77.209 });
  });
});
