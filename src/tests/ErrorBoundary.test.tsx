// @vitest-environment jsdom
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ErrorBoundary } from '../components/ErrorBoundary';

const Boom = (): never => {
  throw new Error('render failed');
};

describe('ErrorBoundary', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it('renders its children when nothing breaks', () => {
    render(<ErrorBoundary><p>All fine</p></ErrorBoundary>);
    expect(screen.getByText('All fine')).toBeInTheDocument();
  });

  it('shows a recovery screen and logs the error when a child throws', () => {
    render(<ErrorBoundary><Boom /></ErrorBoundary>);
    expect(screen.getByRole('heading', { name: 'Display Refresh Required' })).toBeInTheDocument();
    expect(console.error).toHaveBeenCalled();
  });

  it('reloads the page from the button', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    render(<ErrorBoundary><Boom /></ErrorBoundary>);
    await userEvent.click(screen.getByRole('button', { name: /Reload Verdair/ }));
    expect(reload).toHaveBeenCalledOnce();
  });
});
