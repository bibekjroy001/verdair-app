import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoadStatus } from './LoadStatus.tsx';

describe('LoadStatus', () => {
  it('announces loading to screen readers without showing a retry button', () => {
    render(<LoadStatus failure={null} onRetry={() => {}} />);
    expect(screen.getByRole('status')).toHaveTextContent('Reading the air around you');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('names the place when the data is down, as an alert, and lets the person retry', async () => {
    const onRetry = vi.fn();
    render(<LoadStatus failure={{ kind: 'down' }} placeName="Pune" onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toHaveTextContent("Live air data isn't available for Pune right now.");
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Verdair air quality');
    expect(screen.getByRole('button', { name: 'Try again' })).toHaveClass('min-h-11');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('falls back to generic wording and hides retry when there is no place', () => {
    render(<LoadStatus failure={{ kind: 'down' }} />);
    expect(screen.getByRole('alert')).toHaveTextContent('for this place right now');
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });

  it('tells the person how long to wait after a rate limit, and still offers retry', () => {
    render(<LoadStatus failure={{ kind: 'rate', retryAfter: 45 }} placeName="Pune" onRetry={() => {}} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Too many requests. Please wait 45 seconds and try again.');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('asks for a page reload when the human-check pass has expired', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    render(<LoadStatus failure={{ kind: 'session' }} onRetry={() => {}} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Your visit check has expired. Reload the page');
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reload page' }));
    expect(reload).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });

  it('uses the singular for one second', () => {
    render(<LoadStatus failure={{ kind: 'rate', retryAfter: 1 }} />);
    expect(screen.getByRole('alert')).toHaveTextContent('wait 1 second and');
  });
});
