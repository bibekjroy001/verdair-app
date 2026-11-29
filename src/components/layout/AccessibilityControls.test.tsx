import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { AccessibilityControls } from './AccessibilityControls.tsx';

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.contrast;
});

describe('AccessibilityControls', () => {
  it('turns high contrast on and off, keeps the choice and marks the page', async () => {
    const user = userEvent.setup();
    render(<AccessibilityControls />);
    const toggle = screen.getByRole('button', { name: 'High contrast' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.dataset.contrast).toBe('high');
    expect(localStorage.getItem('verdair_pref_highContrast')).toBe('1');

    await user.click(toggle);
    expect(document.documentElement.dataset.contrast).toBeUndefined();
  });

  it('remembers Simple answers across visits', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<AccessibilityControls />);
    await user.click(screen.getByRole('button', { name: 'Simple answers' }));
    unmount();

    render(<AccessibilityControls />);
    expect(screen.getByRole('button', { name: 'Simple answers' })).toHaveAttribute('aria-pressed', 'true');
  });
});
