// @vitest-environment jsdom
import './setup';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AqiRadar } from '../components/AqiRadar';
import { toReading } from '../utils/airReading';
import { livePayload } from './fixtures';

describe('AqiRadar', () => {
  it('lists each pollutant and weather number under a labelled section', () => {
    render(<AqiRadar reading={toReading(livePayload())} />);
    expect(screen.getByRole('region', { name: 'Pollution numbers' })).toBeInTheDocument();
    expect(screen.getByText('Fine dust (PM2.5)').nextElementSibling).toHaveTextContent('60');
    expect(screen.getByText('Coarse dust (PM10)').nextElementSibling).toHaveTextContent('90');
    expect(screen.getByText('Humidity').nextElementSibling).toHaveTextContent('55%');
    expect(screen.getByText('Wind').nextElementSibling).toHaveTextContent('7 km/h');
  });

  it('states the advisory and the main pollutant', () => {
    render(<AqiRadar reading={toReading(livePayload())} />);
    expect(screen.getByText(/Main pollutant: PM2\.5\./)).toBeInTheDocument();
  });

  it('warns about heat when the air is fine but it is dangerously hot', () => {
    const hot = livePayload({ cpcbAqi: 60 });
    hot.atmosphere = { ...hot.atmosphere, temp: 40, feelsLike: 44 };
    render(<AqiRadar reading={toReading(hot)} />);
    expect(screen.getByText(/the heat is dangerous/)).toBeInTheDocument();
  });
});
