import React, { useState } from 'react';
import type { Bar, BarKind, Forecast } from '../utils/forecastBars';
import { CARD, CARD_TITLE } from './ui';

const BAR_COLOR: Record<BarKind, string> = {
  bad: 'bg-amber-500',
  good: 'bg-emerald-500',
  neutral: 'bg-zinc-300 dark:bg-zinc-600',
};

interface Props {
  forecast: Forecast;
  winterNote: boolean;
}

export const InversionTimeline: React.FC<Props> = ({ forecast, winterNote }) => {
  const { bars, currentHour, summary, legend } = forecast;
  const [selected, setSelected] = useState(currentHour);
  const bar: Bar = bars[selected] ?? bars[currentHour];

  return (
    <section aria-labelledby="hourly-title" className={CARD}>
      <h3 id="hourly-title" className={CARD_TITLE}>Hourly forecast</h3>
      {winterNote && (
        <p className="text-sm font-semibold text-amber-900 dark:text-amber-300">Winter smog season: cold nights trap smoke near the ground, so mornings are the worst.</p>
      )}
      <p className="text-sm text-zinc-700 dark:text-zinc-300">{summary}</p>

      <div className={`relative mt-3 rounded-sm focus-within:ring-2 focus-within:ring-emerald-500`}>
        <div className="grid grid-cols-24 gap-1 h-28 items-end" aria-hidden="true">
          {bars.map((b) => (
            <span
              key={b.hour}
              style={{ height: `${Math.round(b.fraction * 100)}%` }}
              className={`rounded-t-sm ${BAR_COLOR[b.kind]} ${b.hour === selected ? 'ring-2 ring-zinc-900 dark:ring-zinc-100' : ''}`}
            />
          ))}
        </div>
        <input
          type="range"
          min={0}
          max={bars.length - 1}
          step={1}
          value={selected}
          onChange={(e) => setSelected(Number(e.target.value))}
          aria-label="Choose an hour of the day"
          aria-valuetext={`${bar.timeLabel}: ${bar.label}`}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
      </div>
      <div className="mt-1 flex justify-between text-xs text-zinc-700 dark:text-zinc-400" aria-hidden="true">
        <span>12 AM</span><span>6 AM</span><span>12 PM</span><span>6 PM</span><span>11 PM</span>
      </div>

      <p className="mt-3 text-sm text-zinc-800 dark:text-zinc-100" aria-live="polite">
        <span className="font-semibold">{bar.timeLabel}{bar.hour === currentHour ? ' (now)' : ''}:</span> {bar.label}
        <span className="text-zinc-600 dark:text-zinc-400"> &middot; {bar.detail}</span>
      </p>
      <p className="mt-1 text-xs text-zinc-700 dark:text-zinc-400">
        <span className="inline-block w-2 h-2 rounded-sm bg-emerald-500 mr-1" aria-hidden="true" />{legend.good}
        <span className="inline-block w-2 h-2 rounded-sm bg-amber-500 ml-3 mr-1" aria-hidden="true" />{legend.bad}
        <span className="ml-3">{legend.note}</span>
      </p>
    </section>
  );
};