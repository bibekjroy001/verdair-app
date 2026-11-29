import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deferred } from './testing/fixtures.ts';

const MESSAGES = '../public/plant/messages.js';
// Mock state is rebuilt for every test in beforeEach, so no test sees another test's deferred or call history.
let firstFrame: ReturnType<typeof deferred<void>>;
let blendRegime: ReturnType<typeof vi.fn>;
let selectRegime: ReturnType<typeof vi.fn>;
let postToParent = vi.fn<(...args: unknown[]) => void>();
let listeners: EventListener[] = [];

const flushFrames = () =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(undefined))));
const tell = (data: unknown, source: unknown = window.parent, origin = window.location.origin) =>
  window.dispatchEvent(new MessageEvent('message', { data, source: source as MessageEventSource, origin }));

beforeEach(async () => {
  firstFrame = deferred<void>();
  blendRegime = vi.fn();
  selectRegime = vi.fn();
  postToParent = vi.fn<(...args: unknown[]) => void>();
  vi.resetModules();
  vi.doMock('../public/plant/animate.js', () => ({ firstFrame: firstFrame.promise }));
  vi.doMock('../public/plant/blend.js', () => ({ blendRegime }));
  vi.doMock('../public/plant/regime.js', () => ({ selectRegime }));
  vi.doMock('../public/plant/regimes/index.js', () => ({ WEATHER_REGIMES: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] }));
  const listen = window.addEventListener.bind(window);
  vi.spyOn(window, 'addEventListener').mockImplementation((type, handler, options) => {
    if (type === 'message') listeners.push(handler as EventListener);
    listen(type, handler, options);
  });
  vi.spyOn(window.parent, 'postMessage').mockImplementation((...args: unknown[]) => postToParent(...args));
  await import(/* @vite-ignore */ MESSAGES);
});

afterEach(async () => {
  await flushFrames(); // let any frame the test left pending post to this test's spy, not the next test's
  listeners.forEach((handler) => window.removeEventListener('message', handler));
  listeners = [];
  vi.restoreAllMocks();
  vi.doUnmock('../public/plant/animate.js');
  vi.doUnmock('../public/plant/blend.js');
  vi.doUnmock('../public/plant/regime.js');
  vi.doUnmock('../public/plant/regimes/index.js');
  document.body.className = '';
});

describe('plant messages', () => {
  it('applies the first weather at once but reveals the plant only after the first frame', async () => {
    tell({ type: 'SET_REGIME', regimeIndex: 1 });
    expect(selectRegime).toHaveBeenCalledWith(1);
    expect(blendRegime).toHaveBeenCalledWith({ id: 'b' }, 1);
    await flushFrames();
    expect(document.body).not.toHaveClass('ready');
    expect(postToParent).not.toHaveBeenCalled();

    firstFrame.resolve();
    await flushFrames();
    expect(document.body).toHaveClass('ready');
    expect(postToParent).toHaveBeenCalledWith({ type: 'PLANT_READY' }, window.location.origin);
  });

  it('keeps later weather changes smooth: it picks the new scene without jumping to it', async () => {
    firstFrame.resolve();
    tell({ type: 'SET_REGIME', regimeIndex: 0 });
    blendRegime.mockClear();
    tell({ type: 'SET_REGIME', regimeIndex: 2 });
    expect(selectRegime).toHaveBeenLastCalledWith(2);
    expect(blendRegime).not.toHaveBeenCalled();
  });

  it('keeps the scene number inside the available scenes', () => {
    tell({ type: 'SET_REGIME', regimeIndex: 99 });
    expect(selectRegime).toHaveBeenLastCalledWith(2);
    tell({ type: 'SET_REGIME', regimeIndex: -4 });
    expect(selectRegime).toHaveBeenLastCalledWith(0);
  });

  it.each([
    ['another window', { type: 'SET_REGIME', regimeIndex: 1 }, {}, window.location.origin],
    ['another origin', { type: 'SET_REGIME', regimeIndex: 1 }, window.parent, 'https://evil.example'],
    ['another message type', { type: 'OTHER', regimeIndex: 1 }, window.parent, window.location.origin],
    ['a non-numeric index', { type: 'SET_REGIME', regimeIndex: '1' }, window.parent, window.location.origin],
  ])('ignores a message from %s', (_, data, source, origin) => {
    tell(data, source, origin);
    expect(selectRegime).not.toHaveBeenCalled();
    expect(blendRegime).not.toHaveBeenCalled();
  });
});
