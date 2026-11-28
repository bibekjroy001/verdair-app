// @vitest-environment jsdom
import './setup';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useLiveAir } from '../hooks/useLiveAir';
import type { Place } from '../types';
import { DELHI, PUNE, deferred, jsonResponse, livePayload } from './fixtures';

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn(async () => jsonResponse(livePayload()));
  vi.stubGlobal('fetch', fetchMock);
});

describe('useLiveAir', () => {
  it('does nothing without a place', () => {
    const { result } = renderHook(() => useLiveAir(null));
    expect(result.current).toEqual({ live: null, isLoading: false, loadFailed: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('loads readings for the place with an encoded name', async () => {
    const place: Place = { name: 'Navi Mumbai & co', lat: 19.03, lon: 73.03, source: 'gps' };
    const { result } = renderHook(() => useLiveAir(place));
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(fetchMock).toHaveBeenCalledWith('/api/weather/live?lat=19.03&lon=73.03&name=Navi%20Mumbai%20%26%20co');
    expect(result.current.live).toMatchObject({ name: 'Navi Mumbai & co', source: 'rules', placeSource: 'gps' });
    expect(result.current.loadFailed).toBe(false);
  });

  it('reports a failure when the server answers with an error or the network drops', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ error: 'nope' }, 502));
    const first = renderHook(() => useLiveAir(DELHI));
    await waitFor(() => expect(first.result.current.loadFailed).toBe(true));
    expect(first.result.current.live).toBeNull();

    fetchMock.mockRejectedValueOnce(new Error('offline'));
    const second = renderHook(() => useLiveAir(PUNE));
    await waitFor(() => expect(second.result.current.loadFailed).toBe(true));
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

  it('drops the previous place\'s data when the new place fails', async () => {
    const { result, rerender } = renderHook(({ p }) => useLiveAir(p), { initialProps: { p: DELHI } });
    await waitFor(() => expect(result.current.live?.name).toBe('New Delhi'));
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    rerender({ p: PUNE });
    await waitFor(() => expect(result.current.loadFailed).toBe(true));
    expect(result.current.live).toBeNull();
  });

  it('ignores a slow answer for a place that is no longer selected', async () => {
    const slow = deferred<Response>();
    fetchMock.mockReturnValueOnce(slow.promise);
    const { result, rerender } = renderHook(({ p }) => useLiveAir(p), { initialProps: { p: DELHI } });
    rerender({ p: PUNE });
    await waitFor(() => expect(result.current.live?.name).toBe('Pune'));
    slow.resolve(jsonResponse(livePayload({ cpcbAqi: 999 })));
    await new Promise((r) => setTimeout(r, 20));
    expect(result.current.live?.name).toBe('Pune');
    expect(result.current.live?.payload.cpcbAqi).toBe(120);
  });

  it('uses the AI insight source when the server provides one', async () => {
    fetchMock.mockResolvedValue(jsonResponse(livePayload({ insightSource: 'gemini' })));
    const { result } = renderHook(() => useLiveAir(DELHI));
    await waitFor(() => expect(result.current.live?.source).toBe('gemini'));
  });
});
