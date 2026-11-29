import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useSuggestions } from './useSuggestions.ts';
import { deferred, flushPromises, jsonResponse } from '../testing/fixtures.ts';

const place = (id: string, name = 'Pune') => ({ id, name, lat: 18.5, lon: 73.8 });
const answering = (...names: string[]) =>
  vi.fn(async () => jsonResponse({ results: names.map((n, i) => place(String(i), n)) }));
const render = (initial: string) => renderHook(({ q }) => useSuggestions(q), { initialProps: { q: initial } });

afterEach(() => vi.unstubAllGlobals());

describe('useSuggestions', () => {
  it('returns nothing for a query shorter than two characters', () => {
    vi.stubGlobal('fetch', vi.fn());
    const { result } = render(' p ');
    expect(result.current).toEqual({ items: [], status: 'idle' });
  });

  it('treats an error answer as a failure with no suggestions', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({ error: 'slow down' }, 429)),
    );
    const { result } = render('pu');
    await waitFor(() => expect(result.current.status).toBe('failed'));
    expect(result.current.items).toEqual([]);
  });

  it('treats an answer in the wrong shape as a failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({ results: [{ id: 1 }] })),
    );
    const { result } = render('pu');
    await waitFor(() => expect(result.current.status).toBe('failed'));
  });

  it('caps the list at five and reports no matches as empty', async () => {
    vi.stubGlobal('fetch', answering(...'abcdefgh'.split('')));
    const { result, rerender } = render('pu');
    await waitFor(() => expect(result.current.items).toHaveLength(5));
    expect(result.current.status).toBe('ready');

    vi.stubGlobal('fetch', answering());
    rerender({ q: 'zz' });
    await waitFor(() => expect(result.current.status).toBe('empty'));
  });

  it('hides the old list as soon as the text changes and shows the new one when it arrives', async () => {
    vi.stubGlobal('fetch', answering('Pune'));
    const { result, rerender } = render('pu');
    await waitFor(() => expect(result.current.items).toHaveLength(1));

    vi.stubGlobal('fetch', answering('Delhi'));
    rerender({ q: 'del' });
    expect(result.current).toEqual({ items: [], status: 'loading' });
    await waitFor(() => expect(result.current.items[0]?.name).toBe('Delhi'));
  });

  it('ignores trailing spaces: the same query keeps its answer and is not fetched again', async () => {
    const fetchMock = answering('Pune');
    vi.stubGlobal('fetch', fetchMock);
    const { result, rerender } = render('pu');
    await waitFor(() => expect(result.current.items).toHaveLength(1));
    rerender({ q: 'pu  ' });
    expect(result.current.items).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('clears the old list when the next search fails', async () => {
    vi.stubGlobal('fetch', answering('Pune'));
    const { result, rerender } = render('pu');
    await waitFor(() => expect(result.current.items).toHaveLength(1));

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline');
      }),
    );
    rerender({ q: 'pun' });
    await waitFor(() => expect(result.current.status).toBe('failed'));
    expect(result.current.items).toEqual([]);
  });

  it('a cancelled request does not overwrite or clear a newer result', async () => {
    const slow = deferred<Response>();
    const fetchMock = vi.fn((url: string) =>
      url.endsWith('pu') ? slow.promise : Promise.resolve(jsonResponse({ results: [place('1', 'Delhi')] })),
    );
    vi.stubGlobal('fetch', fetchMock);
    const { result, rerender } = render('pu');
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    rerender({ q: 'del' });
    await waitFor(() => expect(result.current.items[0]?.name).toBe('Delhi'));

    slow.resolve(jsonResponse({ results: [place('2', 'Pune')] }));
    await act(() => flushPromises());
    expect(result.current.items[0]?.name).toBe('Delhi');
  });

  it('does not show a failure when the request was cancelled by leaving the page', async () => {
    let seenSignal: AbortSignal | null | undefined;
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      seenSignal = init?.signal;
      return new Promise<Response>((_, reject) =>
        seenSignal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))),
      );
    });
    vi.stubGlobal('fetch', fetchMock);
    const { result, unmount } = render('pu');
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    unmount();
    await waitFor(() => expect(seenSignal?.aborted).toBe(true));
    expect(result.current.status).toBe('loading');
  });
});
