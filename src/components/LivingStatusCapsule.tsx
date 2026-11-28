import React from 'react';
import { plainAqiLabel, type AqiTone } from '../utils/airQualityAdvice';

export interface PlantStatePayload {
  droop: number;
  turgor: number;
  sootOpacity: number;
  wetness: number;
  frost: number;
  leafColor: string;
  windSpeed: number;
  regimeName: string;
  regimeIndex?: number;
  sentence: string;
  actionPill: string;
  moodColor?: string;
}

interface LivingStatusCapsuleProps {
  plantState: PlantStatePayload;
  aqi: number;
  temp: number;
  updatedAt: Date | null;
  isLoading: boolean;
  locationName: string;
}

const TONE: Record<AqiTone, string> = {
  good: 'text-emerald-800 dark:text-emerald-400',
  ok: 'text-amber-800 dark:text-amber-400',
  bad: 'text-orange-800 dark:text-orange-400',
  severe: 'text-red-800 dark:text-red-400',
};

export const LivingStatusCapsule: React.FC<LivingStatusCapsuleProps> = ({ plantState, aqi, temp, updatedAt, isLoading, locationName }) => {
  const { label, tone } = plainAqiLabel(aqi);
  const time = updatedAt?.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  return (
    <section aria-label="Air quality now" className="w-full max-w-xl mx-auto px-4 mt-6 text-center">
      <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">{locationName}</p>
      <h1 className={`mt-1 text-5xl font-bold tracking-tight ${TONE[tone]}`}>{label}</h1>
      <p className="mt-3 text-lg leading-snug text-zinc-800 dark:text-zinc-100" aria-live="polite">
        {plantState.sentence}
      </p>
      <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400" aria-live="polite">
        AQI {aqi} &middot; {Math.round(temp)}&deg;C &middot; {isLoading ? 'Updating\u2026' : time ? `Updated ${time}` : ''}
      </p>
    </section>
  );
};