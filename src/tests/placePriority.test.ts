import { describe, expect, it } from 'vitest';
import { canReplace } from '../utils/placePriority';

describe('canReplace', () => {
  it('accepts anything when nothing is chosen yet', () => {
    expect(canReplace(null, 'ip')).toBe(true);
  });
  it('lets GPS replace the network guess but not the other way round', () => {
    expect(canReplace('ip', 'gps')).toBe(true);
    expect(canReplace('gps', 'ip')).toBe(false);
  });
  it('never overrides the person\'s own choice automatically', () => {
    expect(canReplace('user', 'gps')).toBe(false);
    expect(canReplace('user', 'ip')).toBe(false);
    expect(canReplace('gps', 'user')).toBe(true);
  });
});