import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { retryAfterSeconds, useLiveAir } from './useLiveAir.ts';
import type { Place } from '../../shared/types.ts';
import { DELHI, PUNE, deferred, flushPromises, jsonResponse, livePayload } from '../testing/fixtures.ts';

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn(async () => jsonResponse(livePayload()));
  vi.stubGlobal('fetch', fetchMock);
});

describe('useLiveAir', () => {
  it('does nothing without a place', () => {
    const { result } = renderHook(() => useLiveAir(null));
    expect(result.current).toEqual({ live: null, isLoading: false, failure: null });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('loads readings for the place with an encoded name', async () => {
    const place: Place = { name: 'Navi Mumbai & co', lat: 19.03, lon: 73.03, source: 'gps' };
    const { result } = renderHook(() => useLiveAir(place));
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(fetchMock).toHaveBeenCalledWith('/api/weather/live?lat=19.03&lon=73.03&name=Navi%20Mumbai%20%26%20co');
    expect(result.current.live).toMatchObject({ name: 'Navi Mumbai & co', source: 'rules', placeSource: 'gps' });
    expect(result.current.failure).toBeNull();
  });

  it('reports a failure when the server answers with an error or the network drops', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ error: 'nope' }, 502));
    const first = renderHook(() => useLiveAir(DELHI));
    await waitFor(() => expect(first.result.current.failure).toEqual({ kind: 'down' }));
    expect(first.result.current.live).toBeNull();

    fetchMock.mockRejectedValueOnce(new Error('offline'));
    const second = renderHook(() => useLiveAir(PUNE));
    await waitFor(() => expect(second.result.current.failure).toEqual({ kind: 'down' }));
  });

  it('reports a 429 as a rate limit with the Retry-After seconds', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 429, headers: { 'Retry-After': '42' } }));
    const { result } = renderHook(() => useLiveAir(DELHI));
    await waitFor(() => expect(result.current.failure).toEqual({ kind: 'rate', retryAfter: 42 }));
    expect(result.current.live).toBeNull();
  });

  it('reports a 403 as an expired pass, not as an outage', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 403 }));
    const { result } = renderHook(() => useLiveAir(DELHI));
    await waitFor(() => expect(result.current.failure).toEqual({ kind: 'session' }));
  });

  it('clears the failure once a retry succeeds', async () => {
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    const { result, rerender } = renderHook(({ p }) => useLiveAir(p), { initialProps: { p: DELHI } });
    await waitFor(() => expect(result.current.failure).toEqual({ kind: 'down' }));
    rerender({ p: { ...DELHI } });
    await waitFor(() => expect(result.current.live).not.toBeNull());
    expect(result.current.failure).toBeNull();
  });

  it('keeps the old place on screen while loading a new one, then replaces it', async () => {
    const next = deferred<Response>();
    const { result, rerender } = renderHook(({ p }) => useLiveAir(p), { initialProps: { p: DELHI } });
    await waitFor(() => expect(result.current.live?.name).toBe('New Delhi'));
    fetchMock.mockReturnValueOnce(next.promise);
    rerender({ p: PUNE });
    expect(result.current.isLoading).toBe(true);
    next.resolve(jsonResponse(livePayload({ cpcbAqi: 40 })));
    await waitFor(() => expect(result.current.live?.name).toBe('Pune'));
    expect(result.current.live?.payload.cpcbAqi).toBe(40);
  });

  it("drops the previous place's data when the new place fails", async () => {
    const { result, rerender } = renderHook(({ p }) => useLiveAir(p), { initialProps: { p: DELHI } });
    await waitFor(() => expect(result.current.live?.name).toBe('New Delhi'));
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    rerender({ p: PUNE });
    await waitFor(() => expect(result.current.failure).toEqual({ kind: 'down' }));
    expect(result.current.live).toBeNull();
  });

  it('ignores a slow answer for a place that is no longer selected', async () => {
    const slow = deferred<Response>();
    fetchMock.mockReturnValueOnce(slow.promise);
    const { result, rerender } = renderHook(({ p }) => useLiveAir(p), { initialProps: { p: DELHI } });
    rerender({ p: PUNE });
    await waitFor(() => expect(result.current.live?.name).toBe('Pune'));
    slow.resolve(jsonResponse(livePayload({ cpcbAqi: 999 })));
    await act(() => flushPromises());
    expect(result.current.live?.name).toBe('Pune');
    expect(result.current.live?.payload.cpcbAqi).toBe(120);
  });

  it('uses the AI insight source when the server provides one', async () => {
    fetchMock.mockResolvedValue(jsonResponse(livePayload({ insightSource: 'gemini' })));
    const { result } = renderHook(() => useLiveAir(DELHI));
    await waitFor(() => expect(result.current.live?.source).toBe('gemini'));
  });

  it('treats a response that does not match the expected shape as a failure', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ cpcbAqi: 'high' }));
    const { result } = renderHook(() => useLiveAir(DELHI));
    await waitFor(() => expect(result.current.failure).toEqual({ kind: 'down' }));
    expect(result.current.live).toBeNull();
  });
});

describe('retryAfterSeconds', () => {
  it('reads whole seconds, rounds fractions up and defaults to a minute otherwise', () => {
    expect(retryAfterSeconds('30')).toBe(30);
    expect(retryAfterSeconds('1.2')).toBe(2);
    for (const bad of [null, '', '0', '-5', 'Wed, 21 Oct 2026 07:28:00 GMT']) expect(retryAfterSeconds(bad)).toBe(60);
  });
});
