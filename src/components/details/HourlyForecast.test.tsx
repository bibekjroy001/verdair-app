import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { HourlyForecast } from './HourlyForecast.tsx';
import { livePayload } from '../../testing/fixtures.ts';

const forecast = () => {
  const f = livePayload().display.forecast;
  if (!f) throw new Error('fixture has no forecast');
  return f;
};

describe('HourlyForecast', () => {
  it('is a labelled section with a slider that starts on the current hour', () => {
    render(<HourlyForecast forecast={forecast()} />);
    expect(screen.getByRole('region', { name: 'Hourly forecast' })).toBeInTheDocument();
    const slider = screen.getByRole('slider', { name: 'Choose an hour of the day' });
    expect(slider).toHaveValue('10');
    expect(slider).toHaveAttribute('aria-valuetext', '10:00: Best hours for a short outing');
    expect(slider).toHaveAttribute('max', '23');
  });

  it('announces the current hour to screen readers', () => {
    render(<HourlyForecast forecast={forecast()} />);
    const live = screen.getByText(/10:00 \(now\):/).closest('p');
    expect(live).toHaveAttribute('aria-live', 'polite');
    expect(live).toHaveTextContent('Best hours for a short outing · air mixes up to 1600 m');
  });

  it('updates the text and the screen reader value when another hour is chosen', () => {
    render(<HourlyForecast forecast={forecast()} />);
    const slider = screen.getByRole('slider');
    fireEvent.change(slider, { target: { value: '6' } });
    const live = screen.getByText(/06:00:/).closest('p');
    expect(live).toHaveTextContent('06:00: Keep windows closed · air mixes up to 200 m');
    expect(live).not.toHaveTextContent('(now)');
    expect(slider).toHaveAttribute('aria-valuetext', '06:00: Keep windows closed');
  });

  it('shows the winter smog note only when the server sent one', () => {
    const { rerender } = render(<HourlyForecast forecast={{ ...forecast(), winterNote: null }} />);
    expect(screen.queryByText(/Winter smog season/)).not.toBeInTheDocument();
    rerender(<HourlyForecast forecast={{ ...forecast(), winterNote: 'Winter smog season: from the server.' }} />);
    expect(screen.getByText('Winter smog season: from the server.')).toBeInTheDocument();
  });

  it('explains the colours in words, not only colour', () => {
    render(<HourlyForecast forecast={forecast()} />);
    const legend = screen.getByText(/Worst hours/);
    expect(legend).toHaveTextContent('Best hours');
    expect(legend).toHaveTextContent('Taller bar = pollution spreads out more');
  });
});
