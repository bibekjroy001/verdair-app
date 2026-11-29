import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useNearby } from './useNearby.ts';
import { DELHI, PUNE, deferred, jsonResponse } from '../testing/fixtures.ts';

const nearby = (total: number) => ({
  headline: `${total} reports`,
  breakdown: [],
  note: 'Unverified.',
  categories: [],
});
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn(async () => jsonResponse(nearby(2)));
  vi.stubGlobal('fetch', fetchMock);
});

describe('useNearby', () => {
  it('does not fetch without a place', () => {
    const { result } = renderHook(() => useNearby(null));
    expect(result.current.nearby).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('loads reports for the place', async () => {
    const { result } = renderHook(() => useNearby(DELHI));
    await waitFor(() => expect(result.current.nearby).toEqual(nearby(2)));
    expect(fetchMock).toHaveBeenCalledWith('/api/community/nearby?lat=28.61&lon=77.21');
  });

  it('leaves nearby empty when the server fails', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: 'x' }, 500));
    const { result } = renderHook(() => useNearby(DELHI));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await act(async () => {});
    expect(result.current.nearby).toBeNull();
  });

  it('leaves nearby empty when the network is down', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useNearby(DELHI));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await act(async () => {});
    expect(result.current.nearby).toBeNull();
  });

  it("never shows the previous place's reports while the next place loads", async () => {
    const { result, rerender } = renderHook(({ p }) => useNearby(p), { initialProps: { p: DELHI } });
    await waitFor(() => expect(result.current.nearby?.headline).toBe('2 reports'));
    const next = deferred<Response>();
    fetchMock.mockReturnValueOnce(next.promise);
    rerender({ p: PUNE });
    expect(result.current.nearby).toBeNull();
    next.resolve(jsonResponse(nearby(7)));
    await waitFor(() => expect(result.current.nearby?.headline).toBe('7 reports'));
  });

  it("keeps the newest place's reports when an older request finishes late", async () => {
    const slow = deferred<Response>();
    fetchMock.mockReturnValueOnce(slow.promise);
    const { result, rerender } = renderHook(({ p }) => useNearby(p), { initialProps: { p: DELHI } });
    rerender({ p: PUNE });
    await waitFor(() => expect(result.current.nearby?.headline).toBe('2 reports'));
    slow.resolve(jsonResponse(nearby(9)));
    await act(async () => {});
    expect(result.current.nearby?.headline).toBe('2 reports');
  });

  it('reloads on request', async () => {
    const { result } = renderHook(() => useNearby(DELHI));
    await waitFor(() => expect(result.current.nearby?.headline).toBe('2 reports'));
    fetchMock.mockResolvedValueOnce(jsonResponse(nearby(3)));
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.nearby?.headline).toBe('3 reports'));
  });
});
