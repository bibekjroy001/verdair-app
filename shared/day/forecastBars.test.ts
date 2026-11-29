import { describe, expect, it } from 'vitest';
import { mixingForecast } from './forecastBars.ts';
import { buildSchedule } from './mixingWindows.ts';

const day = Array.from({ length: 24 }, (_, h) =>
  h < 6 ? 80 : h < 11 ? 150 + (h - 6) * 40 : h < 13 ? 700 : h < 17 ? 1400 : 300,
);
const schedule = buildSchedule(day, 10)!;
const labels = (aqi: number) => mixingForecast(schedule, aqi).bars.map((b) => b.label);
const BEST = 14; // 1 PM to 5 PM is the best window
const TRAPPED = 7;

describe('mixingForecast labels', () => {
  it('suggests opening windows only while the air is fine', () => {
    expect(labels(60)[BEST]).toBe('Good time to open windows');
    expect(labels(100)[BEST]).toBe('Good time to open windows');
  });

  it('never says open windows above AQI 100 (Riyadh, AQI 121)', () => {
    for (const aqi of [101, 121, 150, 200, 201, 300, 450]) {
      expect(labels(aqi).join('|'), `AQI ${aqi}`).not.toMatch(/open windows|air out/i);
    }
    expect(labels(121)[BEST]).toBe('Best hours for a short outing');
    expect(labels(121)[TRAPPED]).toBe('Keep windows closed');
    expect(labels(121)[11]).toBe('Keep windows mostly closed');
    const evening = buildSchedule(
      day.map((v, h) => (h === 19 ? 1000 : v)),
      10,
    )!;
    expect(mixingForecast(evening, 121).bars[19].label).toBe('Fair hours: keep outings short');
  });

  it('calls the green bars "Least bad hours" at severe AQI, matching the legend', () => {
    const f = mixingForecast(schedule, 332);
    expect(f.bars[BEST].kind).toBe('good');
    expect(f.bars[BEST].label).toBe('Least bad hours');
    expect(f.legend.good).toBe('Least bad hours');
    expect(f.bars[TRAPPED].label).toBe('Keep windows closed');
  });

  it('keeps "Best hours" in the legend when the air is not severe', () => {
    expect(mixingForecast(schedule, 150).legend.good).toBe('Best hours');
  });

  it('names the air with the same word as the headline, not "unhealthy all day"', () => {
    expect(mixingForecast(schedule, 332).summary).toBe(
      'Very unhealthy air right now. The bars show when it is least bad.',
    );
    expect(mixingForecast(schedule, 250).summary).toMatch(/^Unhealthy air right now/);
    expect(mixingForecast(schedule, 450).summary).toMatch(/^Hazardous air right now/);
  });
});
