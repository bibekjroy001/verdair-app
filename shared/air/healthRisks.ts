import { AQI } from './thresholds.ts';

export interface WeatherFacts {
  temp: number;
  humidity: number;
  precip: number;
  aqi: number;
}

const WARM_C = 20;
const MOSQUITO_MIN_C = 22;
const MOSQUITO_MAX_C = 34;
const HOT_C = 32;
const COOL_C = 15;
const VERY_COLD_C = 5;
const HUMID_PERCENT = 60;
const VERY_HUMID_PERCENT = 80;

interface RiskRule {
  message: string;
  applies: (facts: WeatherFacts) => boolean;
}

/** In the order they are shown. */
const RISK_RULES: RiskRule[] = [
  {
    message:
      'Mosquito-borne diseases (dengue, malaria, chikungunya): warm, humid or wet weather helps mosquitoes breed',
    applies: ({ temp, humidity, precip }) =>
      temp >= MOSQUITO_MIN_C && temp <= MOSQUITO_MAX_C && (humidity >= HUMID_PERCENT || precip > 0),
  },
  {
    message: 'Water-borne diseases (cholera, typhoid, diarrhoea): rain can contaminate drinking water',
    applies: ({ temp, precip }) => precip > 0 && temp >= WARM_C,
  },
  {
    message: 'Dehydration, heat exhaustion and heat stroke: high temperature',
    applies: ({ temp }) => temp >= HOT_C,
  },
  {
    message: 'Flu and common colds: cool, dry air helps viruses spread and dries the airways',
    applies: ({ temp, humidity }) => temp <= COOL_C && humidity < HUMID_PERCENT,
  },
  {
    message: 'Cold stress and chest infections: very low temperature',
    applies: ({ temp }) => temp <= VERY_COLD_C,
  },
  {
    message: 'Asthma flare-ups, bronchitis and other breathing problems: polluted air',
    applies: ({ aqi }) => aqi > AQI.POOR,
  },
  {
    message: 'Fungal skin infections and mould allergies: very humid air',
    applies: ({ temp, humidity }) => humidity >= VERY_HUMID_PERCENT && temp >= WARM_C,
  },
];

/**
 * The disease risks that today's weather and air make more likely.
 * It describes conditions, not live outbreak reports. The AI answer is built on top of it.
 */
export function listEnvironmentRisks(facts: WeatherFacts): string[] {
  return RISK_RULES.filter((rule) => rule.applies(facts)).map((rule) => rule.message);
}
