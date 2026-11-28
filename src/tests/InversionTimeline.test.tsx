// @vitest-environment jsdom
import './setup';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { InversionTimeline } from '../components/InversionTimeline';
import { pickForecast } from '../utils/dayView';
import { livePayload } from './fixtures';

const forecast = () => {
  const f = pickForecast(livePayload(), 120);
  if (!f) throw new Error('fixture has no forecast');
  return f;
};

describe('InversionTimeline', () => {
  it('is a labelled section whose slider starts on the current hour', () => {
    render(<InversionTimeline forecast={forecast()} winterNote={false} />);
    expect(screen.getByRole('region', { name: 'Hourly forecast' })).toBeInTheDocument();
    const slider = screen.getByRole('slider', { name: 'Choose an hour of the day' });
    expect(slider).toHaveValue('10');
    expect(slider).toHaveAttribute('aria-valuetext', '10:00: Good time to open windows');
    expect(slider).toHaveAttribute('max', '23');
  });

  it('describes the current hour in a polite live region', () => {
    render(<InversionTimeline forecast={forecast()} winterNote={false} />);
    const live = screen.getByText(/10:00 \(now\):/).closest('p');
    expect(live).toHaveAttribute('aria-live', 'polite');
    expect(live).toHaveTextContent('Good time to open windows · air mixes up to 1600 m');
  });

  it('updates the text and the spoken value when another hour is chosen', () => {
    render(<InversionTimeline forecast={forecast()} winterNote={false} />);
    const slider = screen.getByRole('slider');
    fireEvent.change(slider, { target: { value: '6' } });
    const live = screen.getByText(/06:00:/).closest('p');
    expect(live).toHaveTextContent('06:00: Keep windows closed · air mixes up to 200 m');
    expect(live).not.toHaveTextContent('(now)');
    expect(slider).toHaveAttribute('aria-valuetext', '06:00: Keep windows closed');
  });

  it('shows the winter smog note only when asked', () => {
    const { rerender } = render(<InversionTimeline forecast={forecast()} winterNote={false} />);
    expect(screen.queryByText(/Winter smog season/)).not.toBeInTheDocument();
    rerender(<InversionTimeline forecast={forecast()} winterNote />);
    expect(screen.getByText(/Winter smog season/)).toBeInTheDocument();
  });

  it('explains the colours in words, not only colour', () => {
    render(<InversionTimeline forecast={forecast()} winterNote={false} />);
    const legend = screen.getByText(/Best hours/);
    expect(legend).toHaveTextContent('Worst hours');
    expect(legend).toHaveTextContent('Taller bar = pollution spreads out more');
  });
});
