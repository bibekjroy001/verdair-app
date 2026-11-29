import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DetailsPanel } from './DetailsPanel.tsx';
import type { Live } from '../../hooks/useLiveAir.ts';
import type { LivePayload } from '../../../shared/types.ts';
import { livePayload } from '../../testing/fixtures.ts';

const view = (over: Partial<LivePayload> = {}, extra: { source?: string; onReport?: () => void } = {}) => {
  const payload = livePayload(over);
  const live: Live = { payload, source: extra.source ?? 'rules', name: 'New Delhi' };
  return render(<DetailsPanel live={live} nearby={null} onReport={extra.onReport ?? (() => {})} />);
};

describe('DetailsPanel', () => {
  it('starts collapsed with an accessible toggle', () => {
    view();
    const toggle = screen.getByRole('button', { name: 'Show details' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Pollution numbers')).not.toBeInTheDocument();
  });

  it('expands and collapses, keeping aria-expanded and controls in step', async () => {
    view();
    await userEvent.click(screen.getByRole('button', { name: 'Show details' }));
    const toggle = screen.getByRole('button', { name: 'Hide details' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById(toggle.getAttribute('aria-controls') ?? '')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Pollution numbers' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Hourly forecast' })).toBeInTheDocument();
    await userEvent.click(toggle);
    expect(screen.getByRole('button', { name: 'Show details' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('region', { name: 'Pollution numbers' })).not.toBeInTheDocument();
  });

  it('says whether advice is rule-based or written by AI', async () => {
    view({}, { source: 'gemini' });
    await userEvent.click(screen.getByRole('button', { name: 'Show details' }));
    expect(screen.getByText(/Advice is written by AI/)).toBeInTheDocument();
  });

  it('credits Open-Meteo and OpenStreetMap with real, safe links', async () => {
    view();
    await userEvent.click(screen.getByRole('button', { name: 'Show details' }));
    const meteo = screen.getByRole('link', { name: /^Open-Meteo\.com\s*\(opens in a new tab\)$/ });
    const osm = screen.getByRole('link', { name: /^OpenStreetMap contributors\s*\(opens in a new tab\)$/ });
    expect(meteo).toHaveAttribute('href', 'https://open-meteo.com/');
    expect(osm).toHaveAttribute('href', 'https://www.openstreetmap.org/copyright');
    for (const link of [meteo, osm]) expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(meteo).toHaveClass('focus-visible:ring-2');
    expect(screen.getByText(/Advice is rule-based/)).toBeInTheDocument();
  });

  it('passes the report request up from the neighbourhood card', async () => {
    const onReport = vi.fn();
    view({}, { onReport });
    await userEvent.click(screen.getByRole('button', { name: 'Show details' }));
    await userEvent.click(screen.getByRole('button', { name: /Report it/ }));
    expect(onReport).toHaveBeenCalledOnce();
  });

  it('shows the winter smog note only when the server marks it, not in summer', async () => {
    const { unmount } = view();
    await userEvent.click(screen.getByRole('button', { name: 'Show details' }));
    expect(screen.getByText(/Winter smog season/)).toBeInTheDocument();
    unmount();
    const summer = livePayload();
    view({ atmosphere: { ...summer.atmosphere, observedAt: '2026-07-10T10:00' } });
    await userEvent.click(screen.getByRole('button', { name: 'Show details' }));
    expect(screen.queryByText(/Winter smog season/)).not.toBeInTheDocument();
  });

  it('omits the hourly forecast when there are no mixing heights', async () => {
    view({ mixingHeights: [] });
    await userEvent.click(screen.getByRole('button', { name: 'Show details' }));
    expect(screen.queryByRole('region', { name: 'Hourly forecast' })).not.toBeInTheDocument();
  });
});
