import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NeighbourhoodCard } from './NeighbourhoodCard.tsx';
import type { Nearby } from '../../../shared/types.ts';

const nearby = (over: Partial<Nearby> = {}): Nearby => ({
  headline: 'No reports.',
  breakdown: [],
  note: 'Unverified.',
  categories: [],
  ...over,
});

describe('NeighbourhoodCard', () => {
  it('says it is checking while there is no data yet', () => {
    render(<NeighbourhoodCard nearby={null} onReport={() => {}} />);
    expect(screen.getByRole('region', { name: 'Your neighbourhood' })).toHaveTextContent('Checking for reports nearby');
  });

  it('shows the sentences the server wrote, with the breakdown as a list', () => {
    render(
      <NeighbourhoodCard
        nearby={nearby({
          headline: '3 reports within 5 km.',
          breakdown: ['Burning waste: 2', 'Diesel generator: 1'],
          note: 'Reports are unverified.',
        })}
        onReport={() => {}}
      />,
    );
    expect(screen.getByText('3 reports within 5 km.')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Burning waste: 2',
      'Diesel generator: 1',
    ]);
    expect(screen.getByText('Reports are unverified.')).toBeInTheDocument();
  });

  it('draws no list when there is nothing to break down', () => {
    render(<NeighbourhoodCard nearby={nearby()} onReport={() => {}} />);
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('opens the report form from the button', async () => {
    const onReport = vi.fn();
    render(<NeighbourhoodCard nearby={null} onReport={onReport} />);
    await userEvent.click(screen.getByRole('button', { name: /Report it/ }));
    expect(onReport).toHaveBeenCalledOnce();
  });
});
