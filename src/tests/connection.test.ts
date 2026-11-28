// @vitest-environment jsdom
import './setup';
import { afterEach, describe, expect, it } from 'vitest';
import { isSlowConnection } from '../utils/connection';

const setConnection = (c: object | undefined) => Object.defineProperty(navigator, 'connection', { value: c, configurable: true });

afterEach(() => Reflect.deleteProperty(navigator, 'connection'));

describe('isSlowConnection', () => {
  it('is false when the browser does not say', () => {
    expect(isSlowConnection()).toBe(false);
  });

  it('is true in data-saver mode, on 2G/3G and on a very low downlink', () => {
    setConnection({ saveData: true });
    expect(isSlowConnection()).toBe(true);
    setConnection({ effectiveType: '3g' });
    expect(isSlowConnection()).toBe(true);
    setConnection({ effectiveType: '4g', downlink: 0.8 });
    expect(isSlowConnection()).toBe(true);
  });

  it('is false on a fast connection or when downlink is reported as zero', () => {
    setConnection({ effectiveType: '4g', downlink: 10 });
    expect(isSlowConnection()).toBe(false);
    setConnection({ effectiveType: '4g', downlink: 0 });
    expect(isSlowConnection()).toBe(false);
  });
});
