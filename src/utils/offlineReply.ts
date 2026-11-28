export interface ReplyContext {
  location: string;
  aqi: number;
  pm25: number;
}

/** Used when no LLM provider is configured or reachable. */
export function offlineReply(c: ReplyContext, userText: string): string {
  const q = userText.toLowerCase();
  const feel = c.aqi > 200 ? 'my leaves feel heavy and sooty' : c.aqi > 100 ? 'there is a haze on my leaves' : 'my leaves feel fresh and light';
  const tip = c.aqi > 200 ? 'Keep windows shut and run a purifier.' : c.aqi > 100 ? 'Limit long outdoor exercise and consider a mask.' : 'A little fresh air indoors is a good idea.';
  if (/^\W*(hello|hi|hey)\b/.test(q)) return `Hello! I am Aero. In ${c.location} the AQI is ${c.aqi} and ${feel}.`;
  if (/(mask|window|outside|walk|run|exercise)/.test(q)) return `AQI is ${c.aqi} in ${c.location}. ${tip}`;
  return `In ${c.location} the AQI is ${c.aqi}, PM2.5 is ${Math.round(c.pm25)}, and ${feel}. ${tip}`;
}
