// @vitest-environment jsdom
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deferred } from './fixtures';

const MESSAGES = '../../public/plant/messages.js';
const firstFrame = deferred<void>();
const blendRegime = vi.fn();
const selectRegime = vi.fn();

vi.mock('../../public/plant/animate.js', () => ({ firstFrame: firstFrame.promise }));
vi.mock('../../public/plant/blend.js', () => ({ blendRegime }));
vi.mock('../../public/plant/regime.js', () => ({ selectRegime }));
vi.mock('../../public/plant/regimes/index.js', () => ({ WEATHER_REGIMES: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] }));

const postToParent = vi.fn();
const flushFrames = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(undefined))));
const tell = (data: unknown, source: unknown = window.parent, origin = window.location.origin) =>
  window.dispatchEvent(new MessageEvent('message', { data, source: source as MessageEventSource, origin }));

beforeEach(async () => {
  vi.resetModules();
  vi.spyOn(window.parent, 'postMessage').mockImplementation(postToParent);
  await import(/* @vite-ignore */ MESSAGES);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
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

  it('keeps later weather changes smooth: it selects the regime without jumping to it', async () => {
    firstFrame.resolve();
    tell({ type: 'SET_REGIME', regimeIndex: 0 });
    blendRegime.mockClear();
    tell({ type: 'SET_REGIME', regimeIndex: 2 });
    expect(selectRegime).toHaveBeenLastCalledWith(2);
    expect(blendRegime).not.toHaveBeenCalled();
  });

  it('keeps the regime index inside the available scenes', () => {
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
