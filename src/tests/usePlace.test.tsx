// @vitest-environment jsdom
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { usePlace } from '../hooks/usePlace';
import { deferred, jsonResponse } from './fixtures';

const IP = { name: 'Jaipur', lat: 26.9, lon: 75.8 };
const GPS_NAME = { name: 'Koregaon Park', lat: 18.53, lon: 73.89 };
let gps: ReturnType<typeof deferred<{ latitude: number; longitude: number } | null>>;
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  gps = deferred();
  fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    return jsonResponse({ location: body.mode === 'gps' ? GPS_NAME : IP });
  });
  vi.stubGlobal('fetch', fetchMock);
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition: (ok: (p: unknown) => void, fail: () => void) =>
        void gps.promise.then((c) => (c ? ok({ coords: c }) : fail())),
    },
  });
});

afterEach(() => Reflect.deleteProperty(navigator, 'geolocation'));

describe('usePlace', () => {
  it('starts empty, then shows the network guess', async () => {
    const { result } = renderHook(() => usePlace());
    expect(result.current.place).toBeNull();
    await waitFor(() => expect(result.current.place).toMatchObject({ name: 'Jaipur', source: 'ip' }));
  });

  it('upgrades to GPS with coordinates rounded to about 1 km', async () => {
    const { result } = renderHook(() => usePlace());
    await waitFor(() => expect(result.current.place?.source).toBe('ip'));
    gps.resolve({ latitude: 18.5314159, longitude: 73.8926535 });
    await waitFor(() => expect(result.current.place).toEqual({ name: 'Koregaon Park', lat: 18.53, lon: 73.89, source: 'gps' }));
  });

  it('keeps the visitor\'s own choice when GPS answers later', async () => {
    const { result } = renderHook(() => usePlace());
    await waitFor(() => expect(result.current.place?.source).toBe('ip'));
    act(() => result.current.choose({ name: 'Pune', lat: 18.52, lon: 73.86 }, 'user'));
    gps.resolve({ latitude: 28.6, longitude: 77.2 });
    await act(async () => {});
    expect(result.current.place).toEqual({ name: 'Pune', lat: 18.52, lon: 73.86 });
  });

  it('does not let a weaker source replace a stronger one', async () => {
    const { result } = renderHook(() => usePlace());
    await waitFor(() => expect(result.current.place?.source).toBe('ip'));
    act(() => result.current.choose({ name: 'Pune', lat: 18.52, lon: 73.86 }, 'user'));
    act(() => result.current.choose({ name: 'Other', lat: 1, lon: 1 }, 'ip'));
    expect(result.current.place?.name).toBe('Pune');
  });

  it('falls back to New Delhi when the network lookup fails and GPS is refused', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    gps.resolve(null);
    const { result } = renderHook(() => usePlace());
    await waitFor(() => expect(result.current.place).toMatchObject({ name: 'New Delhi', source: 'ip' }));
  });

  it('retry gives the same place as a new object so data reloads', async () => {
    const { result } = renderHook(() => usePlace());
    await waitFor(() => expect(result.current.place).not.toBeNull());
    const before = result.current.place;
    act(() => result.current.retry());
    expect(result.current.place).toEqual(before);
    expect(result.current.place).not.toBe(before);
  });
});
