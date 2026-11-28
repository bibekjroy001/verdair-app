// @vitest-environment jsdom
import './setup';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoadStatus } from '../components/LoadStatus';

describe('LoadStatus', () => {
  it('announces loading to screen readers without showing a retry button', () => {
    render(<LoadStatus failed={false} onRetry={() => {}} />);
    expect(screen.getByRole('status')).toHaveTextContent('Reading the air around you');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('names the place when loading failed and lets the person retry', async () => {
    const onRetry = vi.fn();
    render(<LoadStatus failed placeName="Pune" onRetry={onRetry} />);
    expect(screen.getByRole('status')).toHaveTextContent("Live air data isn't available for Pune right now.");
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('falls back to generic wording and hides retry when there is no place', () => {
    render(<LoadStatus failed />);
    expect(screen.getByRole('status')).toHaveTextContent('for this place right now');
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });
});
