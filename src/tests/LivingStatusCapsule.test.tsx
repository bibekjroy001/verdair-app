// @vitest-environment jsdom
import './setup';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LivingStatusCapsule } from '../components/LivingStatusCapsule';
import { livePayload } from './fixtures';

const base = {
  plantState: livePayload().plantState,
  aqi: 120,
  temp: 24.4,
  observedAt: '2026-11-28T10:30',
  isLoading: false,
  locationName: 'New Delhi',
  condition: 'Hazy sun',
};

describe('LivingStatusCapsule', () => {
  it('names the region and shows the plain-language air label as the page heading', () => {
    render(<LivingStatusCapsule {...base} />);
    expect(screen.getByRole('region', { name: 'Air quality now' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Moderate' })).toBeInTheDocument();
  });

  it('shows readings with the local observation time', () => {
    render(<LivingStatusCapsule {...base} />);
    expect(screen.getByText(/AQI 120/)).toHaveTextContent('AQI 120 · 24°C · Hazy sun · As of 10:30 local time');
  });

  it('announces the plant sentence and the readings politely', () => {
    render(<LivingStatusCapsule {...base} />);
    expect(screen.getByText('My leaves feel a bit dusty.')).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByText(/AQI 120/)).toHaveAttribute('aria-live', 'polite');
  });

  it('shows an updating note instead of the time while loading', () => {
    render(<LivingStatusCapsule {...base} isLoading />);
    expect(screen.getByText(/AQI 120/)).toHaveTextContent('Updating…');
    expect(screen.getByText(/AQI 120/)).not.toHaveTextContent('As of');
  });

  it('mentions feels-like only when it differs by 3 degrees or more', () => {
    const { rerender } = render(<LivingStatusCapsule {...base} feelsLike={25} />);
    expect(screen.getByText(/AQI 120/)).not.toHaveTextContent('feels');
    rerender(<LivingStatusCapsule {...base} feelsLike={29.6} />);
    expect(screen.getByText(/AQI 120/)).toHaveTextContent('(feels 30°C)');
  });

  it('lets a headline such as extreme heat replace the air label', () => {
    render(<LivingStatusCapsule {...base} headline={{ label: 'Extreme heat', tone: 'bad' }} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Extreme heat');
  });

  it('adds the location note next to the place name', () => {
    render(<LivingStatusCapsule {...base} locationNote="your GPS location" />);
    expect(screen.getByText(/New Delhi/)).toHaveTextContent('New Delhi · your GPS location');
  });
});
