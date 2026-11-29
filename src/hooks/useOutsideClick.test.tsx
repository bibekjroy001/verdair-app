import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useOutsideClick } from './useOutsideClick.ts';

function setup() {
  const inside = document.createElement('div');
  const outside = document.createElement('div');
  document.body.append(inside, outside);
  const onOutside = vi.fn();
  renderHook(() => useOutsideClick({ current: inside }, onOutside));
  return { inside, outside, onOutside };
}

describe('useOutsideClick', () => {
  it('fires for a press outside the element only', () => {
    const { inside, outside, onOutside } = setup();
    inside.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    expect(onOutside).not.toHaveBeenCalled();
    outside.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    expect(onOutside).toHaveBeenCalledOnce();
  });

  it('ignores an event whose target is not a DOM node', () => {
    const { onOutside } = setup();
    const event = new MouseEvent('mousedown');
    Object.defineProperty(event, 'target', { value: window });
    document.dispatchEvent(event);
    expect(onOutside).not.toHaveBeenCalled();
  });
});
