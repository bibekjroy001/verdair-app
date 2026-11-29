import { describe, expect, it } from 'vitest';
import { errorMessage, errorName } from './errors.ts';

describe('errorMessage', () => {
  it('returns the message of an Error', () => {
    expect(errorMessage(new Error('boom'), 'fallback')).toBe('boom');
  });

  it('falls back for an empty message or a value that is not an Error', () => {
    expect(errorMessage(new Error(''), 'fallback')).toBe('fallback');
    expect(errorMessage('boom', 'fallback')).toBe('fallback');
    expect(errorMessage(null, 'fallback')).toBe('fallback');
  });
});

describe('errorName', () => {
  it('reads the name of a DOMException', () => {
    expect(errorName(new DOMException('no', 'NotAllowedError'))).toBe('NotAllowedError');
  });

  it('returns an empty string when there is no name', () => {
    expect(errorName(undefined)).toBe('');
    expect(errorName({})).toBe('');
    expect(errorName({ name: 5 })).toBe('');
  });
});
