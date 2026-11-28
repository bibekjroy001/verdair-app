export interface WeatherFacts {
  temp: number;
  humidity: number;
  precip: number;
  aqi: number;
}

/**
 * Rule-based list of disease risks that today's weather and air favour.
 * It describes conditions, not live outbreak reports, and grounds the AI answer.
 */
export function environmentRisks({ temp, humidity, precip, aqi }: WeatherFacts): string[] {
  const risks: string[] = [];
  if (temp >= 22 && temp <= 34 && (humidity >= 60 || precip > 0)) {
    risks.push('Mosquito-borne diseases (dengue, malaria, chikungunya): warm, humid or wet weather helps mosquitoes breed');
  }
  if (precip > 0 && temp >= 20) {
    risks.push('Water-borne diseases (cholera, typhoid, diarrhoea): rain can contaminate drinking water');
  }
  if (temp >= 32) risks.push('Dehydration, heat exhaustion and heat stroke: high temperature');
  if (temp <= 15 && humidity < 60) risks.push('Flu and common colds: cool, dry air helps viruses spread and dries the airways');
  if (temp <= 5) risks.push('Cold stress and chest infections: very low temperature');
  if (aqi > 150) risks.push('Asthma flare-ups, bronchitis and other breathing problems: polluted air');
  if (humidity >= 80 && temp >= 20) risks.push('Fungal skin infections and mould allergies: very humid air');
  return risks;
}