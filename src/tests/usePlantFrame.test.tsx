// @vitest-environment jsdom
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { usePlantFrame } from '../hooks/usePlantFrame';

let frame: HTMLIFrameElement;
let post: MockInstance<Window['postMessage']>;

const attach = (result: { current: ReturnType<typeof usePlantFrame> }) => {
  result.current.iframeRef.current = frame;
};

const send = (data: unknown, init: { origin?: string; source?: Window | null } = {}) =>
  act(() => {
    window.dispatchEvent(new MessageEvent('message', { data, origin: init.origin ?? window.location.origin, source: init.source === undefined ? frame.contentWindow : init.source }));
  });

beforeEach(() => {
  frame = document.createElement('iframe');
  document.body.append(frame);
  post = vi.spyOn(frame.contentWindow as Window, 'postMessage').mockImplementation(() => {});
});

afterEach(() => {
  frame.remove();
  document.body.style.backgroundColor = '';
  vi.restoreAllMocks();
});

describe('usePlantFrame sending', () => {
  it('posts nothing until real weather data gives a regime', () => {
    const { result, rerender } = renderHook(({ r }) => usePlantFrame(r), { initialProps: { r: null as number | null } });
    attach(result);
    act(() => result.current.syncPlant());
    rerender({ r: null });
    expect(post).not.toHaveBeenCalled();
  });

  it('posts the regime to the same origin once data exists, and again when it changes', () => {
    const { result, rerender } = renderHook(({ r }) => usePlantFrame(r), { initialProps: { r: null as number | null } });
    attach(result);
    rerender({ r: 3 });
    expect(post).toHaveBeenLastCalledWith({ type: 'SET_REGIME', regimeIndex: 3 }, window.location.origin);
    rerender({ r: 0 });
    expect(post).toHaveBeenLastCalledWith({ type: 'SET_REGIME', regimeIndex: 0 }, window.location.origin);
    expect(post).toHaveBeenCalledTimes(2);
  });

  it('sends the regime when the frame finishes loading', () => {
    const { result } = renderHook(() => usePlantFrame(5));
    attach(result);
    act(() => result.current.syncPlant());
    expect(post).toHaveBeenCalledWith({ type: 'SET_REGIME', regimeIndex: 5 }, window.location.origin);
  });
});

describe('usePlantFrame receiving', () => {
  it('becomes ready when the plant says so', () => {
    const { result } = renderHook(() => usePlantFrame(null));
    attach(result);
    expect(result.current.plantReady).toBe(false);
    send({ type: 'PLANT_READY' });
    expect(result.current.plantReady).toBe(true);
  });

  it('ignores messages from another origin or another window', () => {
    const { result } = renderHook(() => usePlantFrame(null));
    attach(result);
    send({ type: 'PLANT_READY' }, { origin: 'https://evil.example' });
    send({ type: 'PLANT_READY' }, { source: window });
    send({ type: 'REGIME_BG', bg: '#123456' }, { origin: 'https://evil.example' });
    expect(result.current.plantReady).toBe(false);
    expect(result.current.backdrop).toBe('#fcfcfd');
  });

  it('takes a valid backdrop colour and paints the page with it', () => {
    const { result } = renderHook(() => usePlantFrame(null));
    attach(result);
    send({ type: 'REGIME_BG', bg: '#123456' });
    expect(result.current.backdrop).toBe('#123456');
    expect(document.body.style.backgroundColor).toBe('rgb(18, 52, 86)');
  });

  it('rejects backdrops that are not six-digit hex colours', () => {
    const { result } = renderHook(() => usePlantFrame(null));
    attach(result);
    for (const bg of ['red', '#fff', 'url(javascript:alert(1))', '#12345g', undefined]) send({ type: 'REGIME_BG', bg });
    send(null);
    expect(result.current.backdrop).toBe('#fcfcfd');
  });

  it('shows the plant anyway if it never reports ready', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => usePlantFrame(null));
    act(() => vi.advanceTimersByTime(7999));
    expect(result.current.plantReady).toBe(false);
    act(() => vi.advanceTimersByTime(2));
    expect(result.current.plantReady).toBe(true);
  });

  it('stops listening after unmount', () => {
    const { result, unmount } = renderHook(() => usePlantFrame(null));
    attach(result);
    unmount();
    expect(() => send({ type: 'PLANT_READY' })).not.toThrow();
    expect(result.current.plantReady).toBe(false);
  });
});
