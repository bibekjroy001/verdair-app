export type WeatherKind = 'clear' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm';

export interface WeatherInfo {
  label: string;
  kind: WeatherKind;
}

/** Open-Meteo describes the sky with WMO weather codes. These are the codes we show. */
const WEATHER_BY_CODE: Record<number, WeatherInfo> = {
  0: { label: 'Clear sky', kind: 'clear' },
  1: { label: 'Mostly clear', kind: 'clear' },
  2: { label: 'Partly cloudy', kind: 'cloud' },
  3: { label: 'Overcast', kind: 'cloud' },
  45: { label: 'Fog', kind: 'fog' },
  48: { label: 'Freezing fog', kind: 'fog' },
  51: { label: 'Light drizzle', kind: 'rain' },
  53: { label: 'Drizzle', kind: 'rain' },
  55: { label: 'Heavy drizzle', kind: 'rain' },
  56: { label: 'Freezing drizzle', kind: 'rain' },
  57: { label: 'Freezing drizzle', kind: 'rain' },
  61: { label: 'Light rain', kind: 'rain' },
  63: { label: 'Rain', kind: 'rain' },
  65: { label: 'Heavy rain', kind: 'rain' },
  66: { label: 'Freezing rain', kind: 'rain' },
  67: { label: 'Freezing rain', kind: 'rain' },
  71: { label: 'Light snow', kind: 'snow' },
  73: { label: 'Snow', kind: 'snow' },
  75: { label: 'Heavy snow', kind: 'snow' },
  77: { label: 'Snow grains', kind: 'snow' },
  80: { label: 'Rain showers', kind: 'rain' },
  81: { label: 'Rain showers', kind: 'rain' },
  82: { label: 'Violent rain showers', kind: 'rain' },
  85: { label: 'Snow showers', kind: 'snow' },
  86: { label: 'Heavy snow showers', kind: 'snow' },
  95: { label: 'Thunderstorm', kind: 'storm' },
  96: { label: 'Thunderstorm with hail', kind: 'storm' },
  99: { label: 'Thunderstorm with hail', kind: 'storm' },
};

/** Unknown or missing codes read as plain cloud. */
export function describeWeather(code: number | null | undefined): WeatherInfo {
  const known = code == null ? undefined : WEATHER_BY_CODE[code];
  return known ?? { label: 'Cloudy', kind: 'cloud' };
}
