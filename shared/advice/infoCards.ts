import { weeklySavingKg } from './lowEmission.ts';
import type { InfoCard, Recommendations } from '../types.ts';

const COMMUTE_KM = 10;
const AIR_CHANGE_DECIMALS = 1;

function indoorCard({ indoorHacks }: Pick<Recommendations, 'indoorHacks'>): InfoCard {
  const airChanges = indoorHacks.airChangesPerHour.toFixed(AIR_CHANGE_DECIMALS);
  return {
    title: 'Clean the air at home',
    text: `A homemade filter box (Corsi-Rosenthal box) clears 90% of dust from a room in about ${indoorHacks.clearanceMinutes} minutes (${airChanges} air changes per hour).`,
    bullets: [indoorHacks.dampMopping, indoorHacks.exhaustTiming],
  };
}

const describeCigarettes = (count: number): string => (count === 1 ? '1 cigarette' : `${count} cigarettes`);

function maskCard({ impactLedger }: Pick<Recommendations, 'impactLedger'>): InfoCard {
  return {
    title: 'What a good mask blocks',
    highlight: { value: String(impactLedger.pm25SparedUg), unit: 'µg of fine dust' },
    text: `That much stays out of your lungs if you wear a well-fitted N95 mask for a long day outdoors. It is about the dose of ${describeCigarettes(impactLedger.cigarettesAvoided)}.`,
  };
}

function choicesCard(isWinter: boolean): InfoCard {
  const heatingTip = isWinter
    ? 'Stay warm without smoke: layers, an electric heater or a hot-water bottle instead of burning wood, coal or waste.'
    : 'Never burn leaves, plastic or garbage, and switch off your engine at red lights.';
  return {
    title: 'Small choices, real impact',
    bullets: [
      `A ${COMMUTE_KM} km commute by metro instead of a petrol car saves about ${weeklySavingKg('car', 'metro', COMMUTE_KM)} kg of CO2 a week.`,
      `The same commute by bus instead of a motorcycle saves about ${weeklySavingKg('motorcycle', 'bus', COMMUTE_KM)} kg a week.`,
      'Cook on LPG or induction instead of wood or dung cakes. Smoke from burning biomass is a major source of indoor fine dust.',
      heatingTip,
    ],
    footnote:
      'CO2 figures are approximate tailpipe averages per passenger-km. Ask the plant for a plan that fits your own day.',
  };
}

/** The "Show details" cards. The text is built here so the app only shows what the server sends. */
export function buildInfoCards(recommendations: Recommendations, isWinter: boolean): InfoCard[] {
  return [indoorCard(recommendations), maskCard(recommendations), choicesCard(isWinter)];
}
