import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StatusHeader } from './StatusHeader.tsx';
import { livePayload } from '../../testing/fixtures.ts';

const base = {
  plantState: livePayload().plantState,
  headline: livePayload().display.headline,
  aqi: 120,
  temperature: 24.4,
  observedAt: '2026-11-28T10:30',
  isLoading: false,
  locationName: 'New Delhi',
  condition: 'Hazy sun',
};

describe('StatusHeader', () => {
  it('names the region and shows the plain-language air label as the page heading', () => {
    render(<StatusHeader {...base} />);
    expect(screen.getByRole('region', { name: 'Air quality now' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'New Delhi: Moderate' })).toBeInTheDocument();
  });

  it('shows readings with the local observation time', () => {
    render(<StatusHeader {...base} />);
    expect(screen.getByText(/AQI 120/)).toHaveTextContent('AQI 120 · 24°C · Hazy sun · As of 10:30 local time');
  });

  it('announces the plant sentence and the readings politely', () => {
    render(<StatusHeader {...base} />);
    expect(screen.getByText('My leaves feel a bit dusty.')).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByText(/AQI 120/)).toHaveAttribute('aria-live', 'polite');
  });

  it('shows an updating note instead of the time while loading', () => {
    render(<StatusHeader {...base} isLoading />);
    expect(screen.getByText(/AQI 120/)).toHaveTextContent('Updating…');
    expect(screen.getByText(/AQI 120/)).not.toHaveTextContent('As of');
  });

  it('mentions feels-like only when it differs by 3 degrees or more', () => {
    const { rerender } = render(<StatusHeader {...base} feelsLike={25} />);
    expect(screen.getByText(/AQI 120/)).not.toHaveTextContent('feels');
    rerender(<StatusHeader {...base} feelsLike={29.6} />);
    expect(screen.getByText(/AQI 120/)).toHaveTextContent('(feels 30°C)');
  });

  it('lets a headline such as extreme heat replace the air label', () => {
    render(<StatusHeader {...base} headline={{ label: 'Extreme heat', tone: 'bad' }} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Extreme heat');
  });

  it('shows the readings in their own section, apart from the headline', () => {
    render(<StatusHeader {...base} />);
    expect(screen.getByRole('region', { name: 'Current readings' })).toHaveTextContent('AQI 120');
    expect(screen.getByRole('region', { name: 'Air quality now' })).not.toHaveTextContent('AQI 120');
  });

  it('shows only the place name above the headline', () => {
    render(<StatusHeader {...base} />);
    expect(screen.getByText(/New Delhi/, { selector: 'p' })).toHaveTextContent(/^New Delhi$/);
  });
});
