import React from 'react';
import type { AirQualityMetrics } from '../services/openMeteoService';
import { CARD, CARD_TITLE, FOCUS } from './ui';

interface AqiRadarProps {
  metrics: AirQualityMetrics;
  onOpenReportModal: () => void;
}

export const AqiRadar: React.FC<AqiRadarProps> = ({ metrics, onOpenReportModal }) => {
  const { aqiResult, pm25, pm10, humidity, windSpeed } = metrics;
  const mainPollutant = aqiResult.dominantPollutant.toUpperCase().replace('PM25', 'PM2.5');

  const rows = [
    { label: 'Fine dust (PM2.5)', value: `${pm25} µg/m³` },
    { label: 'Coarse dust (PM10)', value: `${pm10} µg/m³` },
    { label: 'Humidity', value: `${humidity}%` },
    { label: 'Wind', value: `${windSpeed} km/h` },
  ];

  return (
    <section aria-labelledby="numbers-title" className={CARD}>
      <h3 id="numbers-title" className={CARD_TITLE}>Pollution numbers</h3>
      <p className="text-sm text-zinc-700 dark:text-zinc-300">
        {aqiResult.category.healthAdvisory} Main pollutant: {mainPollutant}.
      </p>
      <dl className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
        {rows.map((r) => (
          <div key={r.label} className="rounded-xl bg-zinc-100 dark:bg-zinc-800 p-2.5">
            <dt className="text-xs text-zinc-700 dark:text-zinc-400">{r.label}</dt>
            <dd className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">{r.value}</dd>
          </div>
        ))}
      </dl>
      <button
        type="button"
        onClick={onOpenReportModal}
        className={`mt-3 text-sm font-semibold text-emerald-800 dark:text-emerald-400 underline underline-offset-2 rounded ${FOCUS}`}
      >
        See smoke or burning nearby? Report it
      </button>
    </section>
  );
};
