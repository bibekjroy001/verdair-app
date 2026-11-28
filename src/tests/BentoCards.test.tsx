// @vitest-environment jsdom
import './setup';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DetailCards, TodayCard } from '../components/BentoCards';
import { livePayload } from './fixtures';

const { routine, indoorHacks, impactLedger } = livePayload().recommendations;

describe('TodayCard', () => {
  it('is a labelled section with the routine advice and both time windows', () => {
    render(<TodayCard routine={routine} />);
    expect(screen.getByRole('region', { name: 'What to do today' })).toBeInTheDocument();
    expect(screen.getByText('Go out later today')).toBeInTheDocument();
    expect(screen.getByText('Walk after nine.')).toBeInTheDocument();
    expect(screen.getByText('Best time outside').nextElementSibling).toHaveTextContent('9 AM - 6 PM');
    expect(screen.getByText('Worst time').nextElementSibling).toHaveTextContent('5 AM - 9 AM');
  });

  it('shows a fog alert as a status only when fog is expected', () => {
    const { rerender } = render(<TodayCard routine={routine} fog={null} />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    rerender(<TodayCard routine={routine} fog={{ level: 'dense', minVisibilityM: 120, activeNow: true, span: '4 AM - 8 AM', label: 'Dense fog until 8 AM' }} />);
    expect(screen.getByRole('status')).toHaveTextContent('Fog alert: Dense fog until 8 AM');
  });
});

describe('DetailCards', () => {
  it('shows the indoor tips and the mask numbers', () => {
    render(<DetailCards indoorHacks={indoorHacks} impactLedger={impactLedger} />);
    expect(screen.getByRole('heading', { name: 'Clean the air at home' })).toBeInTheDocument();
    expect(screen.getByText(/in about 20 minutes/)).toHaveTextContent('5.0 air changes per hour');
    expect(screen.getByText('Damp-mop floors daily.')).toBeInTheDocument();
    expect(screen.getByText(/About 2 cigarettes/)).toBeInTheDocument();
  });

  it('switches the last tip between winter and the rest of the year', () => {
    const { rerender } = render(<DetailCards indoorHacks={indoorHacks} impactLedger={impactLedger} winter />);
    expect(screen.getByText(/Stay warm without smoke/)).toBeInTheDocument();
    rerender(<DetailCards indoorHacks={indoorHacks} impactLedger={impactLedger} winter={false} />);
    expect(screen.getByText(/Never burn leaves/)).toBeInTheDocument();
    expect(screen.queryByText(/Stay warm without smoke/)).not.toBeInTheDocument();
  });
});
