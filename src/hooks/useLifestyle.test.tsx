import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useLifestyle } from './useLifestyle.ts';

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe('useLifestyle', () => {
  it('starts empty and remembers what the person says in this browser', () => {
    const { result } = renderHook(() => useLifestyle());
    expect(result.current.lifestyle).toBe('');
    act(() => result.current.setLifestyle('I run at 6am'));
    expect(result.current.lifestyle).toBe('I run at 6am');
    expect(localStorage.getItem('verdair_lifestyle')).toBe('I run at 6am');
  });

  it('reads what was stored earlier, and forgets it when cleared', () => {
    localStorage.setItem('verdair_lifestyle', 'asthma');
    const { result } = renderHook(() => useLifestyle());
    expect(result.current.lifestyle).toBe('asthma');
    act(() => result.current.setLifestyle(''));
    expect(result.current.lifestyle).toBe('');
    expect(localStorage.getItem('verdair_lifestyle')).toBeNull();
  });

  it('keeps working for the session when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const { result } = renderHook(() => useLifestyle());
    expect(result.current.lifestyle).toBe('');
    act(() => result.current.setLifestyle('walks the dog'));
    expect(result.current.lifestyle).toBe('walks the dog');
  });
});
