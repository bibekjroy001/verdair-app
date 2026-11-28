import React from 'react';
import type { PlantStatePayload } from '../types';
import { plainAqiLabel, type AqiTone } from '../utils/airQualityAdvice';

interface LivingStatusCapsuleProps {
  plantState: PlantStatePayload;
  aqi: number;
  temp: number;
  observedAt?: string;
  isLoading: boolean;
  locationName: string;
  condition: string;
  feelsLike?: number;
  headline?: { label: string; tone: AqiTone };
  locationNote?: string;
}

const TONE: Record<AqiTone, string> = {
  good: 'text-emerald-800 dark:text-emerald-400',
  ok: 'text-amber-800 dark:text-amber-400',
  bad: 'text-orange-800 dark:text-orange-400',
  severe: 'text-red-800 dark:text-red-400',
};

export const LivingStatusCapsule: React.FC<LivingStatusCapsuleProps> = ({ plantState, aqi, temp, observedAt, isLoading, locationName, condition, feelsLike, headline, locationNote }) => {
  const { label, tone } = headline ?? plainAqiLabel(aqi);
  const localTime = observedAt?.slice(11, 16);

  return (
    <section aria-label="Air quality now" className="w-full max-w-xl mx-auto px-4 mt-6 text-center">
      <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">{locationName}{locationNote ? <span className="font-normal"> &middot; {locationNote}</span> : null}</p>
      <h1 className={`mt-1 text-5xl font-bold tracking-tight ${TONE[tone]}`}>{label}</h1>
      <p className="mt-3 text-lg leading-snug text-zinc-800 dark:text-zinc-100" aria-live="polite">
        {plantState.sentence}
      </p>
      <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400" aria-live="polite">
        AQI {aqi} &middot; {Math.round(temp)}&deg;C{feelsLike != null && Math.abs(feelsLike - temp) >= 3 ? ` (feels ${Math.round(feelsLike)}\u00B0C)` : ''} &middot; {condition} &middot; {isLoading ? 'Updating\u2026' : localTime ? `As of ${localTime} local time` : ''}
      </p>
    </section>
  );
};