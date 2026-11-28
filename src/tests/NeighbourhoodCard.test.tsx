// @vitest-environment jsdom
import './setup';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NeighbourhoodCard, type Nearby } from '../components/NeighbourhoodCard';

const nearby = (over: Partial<Nearby>): Nearby => ({ total: 0, byCategory: {}, newestMinutesAgo: null, radiusKm: 5, ...over });

describe('NeighbourhoodCard', () => {
  it('says it is checking while there is no data yet', () => {
    render(<NeighbourhoodCard nearby={null} onReport={() => {}} />);
    expect(screen.getByRole('region', { name: 'Your neighbourhood' })).toHaveTextContent('Checking for reports nearby');
  });

  it('says so when nobody reported anything', () => {
    render(<NeighbourhoodCard nearby={nearby({})} onReport={() => {}} />);
    expect(screen.getByText('No smoke reports within 5 km in the last 24 hours.')).toBeInTheDocument();
  });

  it('counts reports by category with a readable age', () => {
    render(<NeighbourhoodCard nearby={nearby({ total: 3, byCategory: { waste_burning: 2, diesel_genset: 1 }, newestMinutesAgo: 12 })} onReport={() => {}} />);
    expect(screen.getByText(/3 reports within 5 km/)).toHaveTextContent('Latest 12 min ago.');
    expect(screen.getByText('Burning waste: 2')).toBeInTheDocument();
    expect(screen.getByText('Diesel generator: 1')).toBeInTheDocument();
  });

  it('uses singular wording and hours for older reports', () => {
    render(<NeighbourhoodCard nearby={nearby({ total: 1, byCategory: { unknown: 1 }, newestMinutesAgo: 150 })} onReport={() => {}} />);
    expect(screen.getByText(/1 report within/)).toHaveTextContent('Latest 3 h ago.');
    expect(screen.getByText('Smoke report: 1')).toBeInTheDocument();
  });

  it('opens the report form from the button', async () => {
    const onReport = vi.fn();
    render(<NeighbourhoodCard nearby={null} onReport={onReport} />);
    await userEvent.click(screen.getByRole('button', { name: /Report it/ }));
    expect(onReport).toHaveBeenCalledOnce();
  });
});
