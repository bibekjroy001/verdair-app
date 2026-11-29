import { afterEach, describe, expect, it, vi } from 'vitest';
import { readPreference, writePreference } from './preferences.ts';

afterEach(() => localStorage.clear());

describe('preferences', () => {
  it('saves and reads a choice, defaulting to off', () => {
    expect(readPreference('simpleAnswers')).toBe(false);
    writePreference('simpleAnswers', true);
    expect(readPreference('simpleAnswers')).toBe(true);
  });

  it('stays off and does not throw when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(readPreference('highContrast')).toBe(false);
    expect(() => writePreference('highContrast', true)).not.toThrow();
  });
});
