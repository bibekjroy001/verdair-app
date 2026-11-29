import type { FogOutlook } from '../../../shared/day/fog.ts';
import type { Recommendations } from '../../../shared/types.ts';
import { CARD_TITLE, CONTENT_COLUMN, TEXT_BODY, TEXT_HEADING, TEXT_MUTED, TILE } from '../ui.ts';

interface TodayCardProps {
  routine: Recommendations['routine'];
  fog?: FogOutlook | null;
}

interface WindowTileProps {
  label: string;
  value: string;
  tileColor: string;
  valueColor: string;
}

function WindowTile({ label, value, tileColor, valueColor }: WindowTileProps) {
  return (
    <div className={`${TILE} ${tileColor}`}>
      <dt className={`text-xs ${TEXT_MUTED}`}>{label}</dt>
      <dd className={`font-semibold ${valueColor}`}>{value}</dd>
    </div>
  );
}

function SafeAndWorstTimes({ routine }: { routine: Recommendations['routine'] }) {
  return (
    <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
      <WindowTile
        label="Best time outside"
        value={routine.safeWindowLabel}
        tileColor="bg-emerald-50"
        valueColor="text-emerald-900"
      />
      <WindowTile
        label="Worst time"
        value={routine.worstWindowLabel}
        tileColor="bg-amber-50"
        valueColor="text-amber-900"
      />
    </dl>
  );
}

function FogAlert({ fog }: { fog: FogOutlook }) {
  return (
    <p role="status" className={`mt-3 ${TILE} bg-zinc-100 text-sm ${TEXT_HEADING}`}>
      <span className="font-semibold">Fog alert: </span>
      {fog.label}
    </p>
  );
}

export function TodayCard({ routine, fog }: TodayCardProps) {
  return (
    <section aria-labelledby="today-title" className={`${CONTENT_COLUMN} mt-10`}>
      <div className="border-t border-black/[0.08] pt-5">
        <h2 id="today-title" className={CARD_TITLE}>
          What to do today
        </h2>
        <p className={`text-xl font-bold ${TEXT_HEADING}`}>{routine.headline}</p>
        <p className={`mt-1 text-base ${TEXT_BODY} leading-relaxed`}>{routine.walkAdvice}</p>
        <SafeAndWorstTimes routine={routine} />
        {fog && <FogAlert fog={fog} />}
      </div>
    </section>
  );
}
