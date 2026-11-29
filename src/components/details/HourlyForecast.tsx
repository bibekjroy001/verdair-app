import { useState } from 'react';
import type { Bar, BarKind, Forecast } from '../../../shared/day/forecastBars.ts';
import { CARD, CARD_TITLE, TEXT_BODY, TEXT_MUTED, TEXT_STRONG, TEXT_SUBTLE } from '../ui.ts';

const BAR_COLOR: Record<BarKind, string> = {
  bad: 'bg-amber-500',
  good: 'bg-emerald-500',
  neutral: 'bg-zinc-300',
};

const HOUR_LABELS = ['12 AM', '6 AM', '12 PM', '6 PM', '11 PM'];

interface HourChartProps {
  bars: Bar[];
  selectedBar: Bar;
  selectedHour: number;
  onSelectHour: (hour: number) => void;
}

function Bars({ bars, selectedHour }: { bars: Bar[]; selectedHour: number }) {
  return (
    <div className="grid grid-cols-24 gap-1 h-28 items-end" aria-hidden="true">
      {bars.map((bar) => (
        <span
          key={bar.hour}
          style={{ height: `${Math.round(bar.fraction * 100)}%` }}
          className={`rounded-t-sm ${BAR_COLOR[bar.kind]} ${bar.hour === selectedHour ? 'ring-2 ring-zinc-900' : ''}`}
        />
      ))}
    </div>
  );
}

/** The slider covers the whole 112 px tall chart, so it is a large touch target. */
function HourChart({ bars, selectedBar, selectedHour, onSelectHour }: HourChartProps) {
  return (
    <div className="relative mt-3 rounded-sm focus-within:ring-2 focus-within:ring-emerald-500">
      <Bars bars={bars} selectedHour={selectedHour} />
      <input
        type="range"
        min={0}
        max={bars.length - 1}
        step={1}
        value={selectedHour}
        onChange={(event) => onSelectHour(Number(event.target.value))}
        aria-label="Choose an hour of the day"
        aria-valuetext={`${selectedBar.timeLabel}: ${selectedBar.label}`}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
      />
    </div>
  );
}

function HourLabels() {
  return (
    <div className={`mt-1 flex justify-between text-xs ${TEXT_MUTED}`} aria-hidden="true">
      {HOUR_LABELS.map((label) => (
        <span key={label}>{label}</span>
      ))}
    </div>
  );
}

function SelectedHour({ bar, isNow }: { bar: Bar; isNow: boolean }) {
  return (
    <p className={`mt-3 text-sm ${TEXT_STRONG}`} aria-live="polite">
      <span className="font-semibold">
        {bar.timeLabel}
        {isNow ? ' (now)' : ''}:
      </span>{' '}
      {bar.label}
      <span className={TEXT_SUBTLE}> &middot; {bar.detail}</span>
    </p>
  );
}

function Legend({ legend }: { legend: Forecast['legend'] }) {
  return (
    <p className={`mt-1 text-xs ${TEXT_MUTED}`}>
      <span className="inline-block w-2 h-2 rounded-sm bg-emerald-500 mr-1" aria-hidden="true" />
      {legend.good}
      <span className="inline-block w-2 h-2 rounded-sm bg-amber-500 ml-3 mr-1" aria-hidden="true" />
      {legend.bad}
      <span className="ml-3">{legend.note}</span>
    </p>
  );
}

export function HourlyForecast({ forecast }: { forecast: Forecast }) {
  const { bars, currentHour, summary, legend, winterNote } = forecast;
  const [selectedHour, setSelectedHour] = useState(currentHour);
  const selectedBar = bars[selectedHour] ?? bars[currentHour];

  return (
    <section aria-labelledby="hourly-title" className={CARD}>
      <h3 id="hourly-title" className={CARD_TITLE}>
        Hourly forecast
      </h3>
      {winterNote && <p className="text-sm font-semibold text-amber-900">{winterNote}</p>}
      <p className={`text-sm ${TEXT_BODY}`}>{summary}</p>
      <HourChart bars={bars} selectedBar={selectedBar} selectedHour={selectedHour} onSelectHour={setSelectedHour} />
      <HourLabels />
      <SelectedHour bar={selectedBar} isNow={selectedBar.hour === currentHour} />
      <Legend legend={legend} />
    </section>
  );
}
