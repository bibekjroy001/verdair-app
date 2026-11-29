import { describe, expect, it } from 'vitest';
import { buildHeatDay } from '../../shared/day/heat.ts';
import { buildInfoCards } from '../../shared/advice/infoCards.ts';
import { clearanceMinutes, heatRoutine, impactLedger, indoorHacks } from './advice.ts';

describe('clearanceMinutes', () => {
  it('takes longer as the outdoor air gets dirtier', () => {
    const minutes = [80, 150, 300, 400].map(clearanceMinutes);
    expect(minutes).toEqual([14, 26, 52, 69]);
    for (let i = 1; i < minutes.length; i++) expect(minutes[i]).toBeGreaterThan(minutes[i - 1]);
  });

  it('does not shorten the estimate for air cleaner than AQI 80, and caps it at two hours', () => {
    expect(clearanceMinutes(20)).toBe(clearanceMinutes(80));
    expect(clearanceMinutes(5000)).toBe(120);
  });

  it('feeds the indoor hacks and the card text', () => {
    expect(indoorHacks(374).clearanceMinutes).toBe(65);
    const card = buildInfoCards(
      { routine: heatRoutine(40, null), indoorHacks: indoorHacks(374), impactLedger: impactLedger(60) },
      false,
    )[0];
    expect(card.text).toMatch(/in about 65 minutes/);
  });
});

describe('indoorHacks', () => {
  it('scales the filter box air changes with the AQI between 2.5 and 6.5', () => {
    expect(indoorHacks(20).airChangesPerHour).toBe(2.5);
    expect(indoorHacks(250).airChangesPerHour).toBe(5);
    expect(indoorHacks(900).airChangesPerHour).toBe(6.5);
  });

  it('skips the damp-mopping warning only when the air is good', () => {
    expect(indoorHacks(40).dampMopping).toMatch(/Normal cleaning/);
    expect(indoorHacks(60).dampMopping).toMatch(/microfiber/);
  });
});

describe('impactLedger', () => {
  it('works out the dose from first principles: 12 m3 a day, 40% outdoors, 95% stopped by an N95', () => {
    // 60 ug/m3 x 12 m3 x 0.4 = 288 ug breathed; the mask stops 95% = 273.6 ug; one cigarette is 22 x 12 = 264 ug.
    expect(impactLedger(60)).toMatchObject({ pm25SparedUg: 274, cigarettesAvoided: 1.04 });
    expect(impactLedger(100)).toMatchObject({ pm25SparedUg: 456, cigarettesAvoided: 1.73 });
    expect(impactLedger(0)).toMatchObject({ pm25SparedUg: 0, cigarettesAvoided: 0 });
  });

  it('keeps the two numbers consistent: micrograms divided by 264 give the cigarettes', () => {
    for (const pm25 of [12, 35, 80, 250, 400]) {
      const { pm25SparedUg, cigarettesAvoided } = impactLedger(pm25);
      expect(cigarettesAvoided).toBeCloseTo(pm25SparedUg / 264, 1);
    }
  });

  it('states its assumptions', () => {
    expect(impactLedger(60).explanation).toBe(
      'Assumes 12 m3 of air a day, 40% of the day outdoors, a mask that stops 95% of fine dust, and 22 µg/m3 over 24 hours as one cigarette.',
    );
  });

  it('says on the card what the number means, in the singular for one cigarette', () => {
    const base = { routine: heatRoutine(40, null), indoorHacks: indoorHacks(100) };
    const card = (cigarettes: number) =>
      buildInfoCards(
        { ...base, impactLedger: { pm25SparedUg: 264, cigarettesAvoided: cigarettes, explanation: '' } },
        false,
      )[1];
    expect(card(1).text).toBe(
      'That much stays out of your lungs if you wear a well-fitted N95 mask for a long day outdoors. It is about the dose of 1 cigarette.',
    );
    expect(card(2.5).text).toMatch(/dose of 2\.5 cigarettes\.$/);
    expect(card(1).highlight).toEqual({ value: '264', unit: 'µg of fine dust' });
  });
});

describe('heatRoutine', () => {
  const day = buildHeatDay(
    Array.from({ length: 24 }, (_, hour) => (hour >= 11 && hour < 17 ? 42 : 28)),
    20,
  );

  it('names the hot hours, and says tomorrow once they are over', () => {
    expect(heatRoutine(42, day).walkAdvice).toMatch(/between tomorrow 11 AM - 5 PM/);
    expect(heatRoutine(42, day).worstWindowLabel).toBe('Tomorrow 11 AM - 5 PM');
  });

  it('falls back to the afternoon without hourly data', () => {
    expect(heatRoutine(42, null)).toMatchObject({
      safeWindowLabel: 'Early morning or evening',
      worstWindowLabel: 'Afternoon',
    });
    expect(heatRoutine(41.6, null).headline).toBe('Extreme heat. It feels like 42°C.');
  });
});
