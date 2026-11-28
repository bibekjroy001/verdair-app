import React, { useState } from 'react';
import type { DaySchedule, HourSlot } from '../utils/mixingWindows';
import { CARD, CARD_TITLE, FOCUS } from './ui';

const ACTION_LABEL: Record<HourSlot['action'], string> = {
  BEST_TIME: 'Good time to open windows',
  ACCEPTABLE: 'Okay to air out briefly',
  LIMIT: 'Keep windows mostly closed',
  AVOID: 'Keep windows closed',
};

const MIN_SCALE_M = 1500;
const SEVERE_AQI = 200;

function barColor(s: HourSlot): string {
  if (s.trap) return 'bg-amber-500';
  if (s.best) return 'bg-emerald-500';
  return 'bg-zinc-300 dark:bg-zinc-600';
}

interface Props {
  schedule: DaySchedule;
  aqi: number;
  winter: boolean;
}

export const InversionTimeline: React.FC<Props> = ({ schedule, aqi, winter }) => {
  const { slots, currentHour, summary } = schedule;
  const [selected, setSelected] = useState(currentHour);
  const slot = slots[selected] ?? slots[currentHour];
  const scale = Math.max(MIN_SCALE_M, ...slots.map((s) => s.heightMeters));
  const severe = aqi > SEVERE_AQI;
  const actionLabel = (s: HourSlot) => (severe ? 'Keep windows closed' : ACTION_LABEL[s.action]);

  return (
    <section aria-labelledby="hourly-title" className={CARD}>
      <h3 id="hourly-title" className={CARD_TITLE}>Hourly forecast</h3>
      {winter && aqi > 100 && (
        <p className="text-sm font-semibold text-amber-900 dark:text-amber-300">Winter smog season: cold nights trap smoke near the ground, so mornings are the worst.</p>
      )}
      <p className="text-sm text-zinc-700 dark:text-zinc-300">
        {severe ? 'Air is unhealthy all day. The bars show when it is least bad.' : summary}
      </p>

      <div className="mt-3 grid grid-cols-24 gap-1 h-28 items-end">
        {slots.map((s) => (
          <button
            key={s.hour}
            type="button"
            onClick={() => setSelected(s.hour)}
            aria-pressed={s.hour === selected}
            aria-label={`${s.timeLabel}: ${actionLabel(s)}`}
            className={`h-full flex items-end rounded-sm ${FOCUS}`}
          >
            <span
              style={{ height: `${Math.max(14, Math.round((s.heightMeters / scale) * 100))}%` }}
              className={`w-full rounded-t-sm ${barColor(s)} ${s.hour === selected ? 'ring-2 ring-zinc-900 dark:ring-zinc-100' : ''}`}
            />
          </button>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-zinc-700 dark:text-zinc-400" aria-hidden="true">
        <span>12 AM</span><span>6 AM</span><span>12 PM</span><span>6 PM</span><span>11 PM</span>
      </div>

      <p className="mt-3 text-sm text-zinc-800 dark:text-zinc-100" aria-live="polite">
        <span className="font-semibold">{slot.timeLabel}{slot.hour === currentHour ? ' (now)' : ''}:</span> {actionLabel(slot)}
        <span className="text-zinc-600 dark:text-zinc-400"> &middot; air mixes up to {slot.heightMeters} m</span>
      </p>
      <p className="mt-1 text-xs text-zinc-700 dark:text-zinc-400">
        <span className="inline-block w-2 h-2 rounded-sm bg-emerald-500 mr-1" aria-hidden="true" />Best hours
        <span className="inline-block w-2 h-2 rounded-sm bg-amber-500 ml-3 mr-1" aria-hidden="true" />Worst hours
        <span className="ml-3">Taller bar = pollution spreads out more</span>
      </p>
    </section>
  );
};
