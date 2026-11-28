import React, { useState } from 'react';
import type { InversionAnalysis, HourlyAtmosphericProfile } from '../utils/inversionEngine';
import { CARD, CARD_TITLE, FOCUS } from './ui';

const ACTION_LABEL: Record<HourlyAtmosphericProfile['recommendedOutdoorAction'], string> = {
  BEST_TIME: 'Good time to open windows',
  ACCEPTABLE: 'Okay to air out briefly',
  LIMIT: 'Keep windows mostly closed',
  AVOID: 'Keep windows closed',
};

const MAX_MIXING_HEIGHT = 1500;

function barColor(h: HourlyAtmosphericProfile): string {
  if (h.isMorningTrap) return 'bg-amber-500';
  if (h.isSolarWindow) return 'bg-emerald-500';
  return 'bg-zinc-300 dark:bg-zinc-600';
}

const SEVERE_AQI = 200;

export const InversionTimeline: React.FC<{ inversion: InversionAnalysis; aqi: number; winter: boolean }> = ({ inversion, aqi, winter }) => {
  const { hourlyTimeline, currentHour, summaryAdvisory } = inversion;
  const [selected, setSelected] = useState(currentHour);
  const hour = hourlyTimeline[selected] ?? hourlyTimeline[currentHour];
  const summary = aqi > SEVERE_AQI ? 'Air is unhealthy all day. The bars show when it is least bad.' : summaryAdvisory;
  const actionLabel = (h: HourlyAtmosphericProfile) =>
    aqi > SEVERE_AQI ? 'Keep windows closed' : ACTION_LABEL[h.recommendedOutdoorAction];

  return (
    <section aria-labelledby="hourly-title" className={CARD}>
      <h3 id="hourly-title" className={CARD_TITLE}>Hourly forecast</h3>
      {winter && aqi > 100 && <p className="text-sm font-semibold text-amber-900 dark:text-amber-300">Winter smog season: cold nights trap smoke near the ground, so mornings are the worst.</p>}
      <p className="text-sm text-zinc-700 dark:text-zinc-300">{summary}</p>

      <div className="mt-3 grid grid-cols-24 gap-1 h-28 items-end">
        {hourlyTimeline.map((item) => {
          const height = Math.max(14, Math.round((item.mixingHeightMeters / MAX_MIXING_HEIGHT) * 100));
          return (
            <button
              key={item.hour}
              type="button"
              onClick={() => setSelected(item.hour)}
              aria-pressed={item.hour === selected}
              aria-label={`${item.timeLabel}: ${actionLabel(item)}`}
              className={`h-full flex items-end rounded-sm ${FOCUS}`}
            >
              <span
                style={{ height: `${height}%` }}
                className={`w-full rounded-t-sm ${barColor(item)} ${item.hour === selected ? 'ring-2 ring-zinc-900 dark:ring-zinc-100' : ''}`}
              />
            </button>
          );
        })}
      </div>
      <div className="mt-1 flex justify-between text-xs text-zinc-700 dark:text-zinc-400" aria-hidden="true">
        <span>12 AM</span><span>6 AM</span><span>12 PM</span><span>6 PM</span><span>11 PM</span>
      </div>

      <p className="mt-3 text-sm text-zinc-800 dark:text-zinc-100" aria-live="polite">
        <span className="font-semibold">{hour.timeLabel}{hour.hour === currentHour ? ' (now)' : ''}:</span>{' '}
        {actionLabel(hour)}
      </p>
      <p className="mt-1 text-xs text-zinc-700 dark:text-zinc-400">
        <span className="inline-block w-2 h-2 rounded-sm bg-emerald-500 mr-1" aria-hidden="true" />Best hours
        <span className="inline-block w-2 h-2 rounded-sm bg-amber-500 ml-3 mr-1" aria-hidden="true" />Worst hours
        <span className="ml-3">Taller bar = pollution spreads out more</span>
      </p>
    </section>
  );
};
