import React from 'react';
import type { AirReading } from '../utils/airReading';
import { CARD, CARD_TITLE } from './ui';

export const AqiRadar: React.FC<{ reading: AirReading }> = ({ reading }) => {
  const rows = [
    { label: 'Fine dust (PM2.5)', value: `${reading.pm25} µg/m³` },
    { label: 'Coarse dust (PM10)', value: `${reading.pm10} µg/m³` },
    { label: 'Humidity', value: `${reading.humidity}%` },
    { label: 'Wind', value: `${reading.windSpeed} km/h` },
  ];

  return (
    <section aria-labelledby="numbers-title" className={CARD}>
      <h3 id="numbers-title" className={CARD_TITLE}>Pollution numbers</h3>
      <p className="text-sm text-zinc-700 dark:text-zinc-300">
        {reading.advisory} Main pollutant: {reading.mainPollutant}.
      </p>
      <dl className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
        {rows.map((r) => (
          <div key={r.label} className="rounded-xl bg-zinc-100 dark:bg-zinc-800 p-2.5">
            <dt className="text-xs text-zinc-700 dark:text-zinc-400">{r.label}</dt>
            <dd className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">{r.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
};