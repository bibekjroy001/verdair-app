import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TodayCard } from './TodayCard.tsx';
import { livePayload } from '../../testing/fixtures.ts';

const { routine } = livePayload().recommendations;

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
    rerender(
      <TodayCard
        routine={routine}
        fog={{
          level: 'dense',
          minVisibilityM: 120,
          isActiveNow: true,
          span: '4 AM - 8 AM',
          label: 'Dense fog until 8 AM',
        }}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Fog alert: Dense fog until 8 AM');
  });
});
