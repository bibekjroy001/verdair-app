import type { LivePayload } from '../../../shared/types.ts';
import { CARD, CARD_TITLE, TEXT_BODY, TEXT_HEADING, TEXT_MUTED, TILE } from '../ui.ts';

interface Props {
  atmosphere: LivePayload['atmosphere'];
  advisory: string;
  mainPollutant: string;
}

function Reading({ label, value }: { label: string; value: string }) {
  return (
    <div className={`${TILE} bg-zinc-100`}>
      <dt className={`text-xs ${TEXT_MUTED}`}>{label}</dt>
      <dd className={`text-sm font-semibold ${TEXT_HEADING}`}>{value}</dd>
    </div>
  );
}

export function PollutionNumbers({ atmosphere, advisory, mainPollutant }: Props) {
  return (
    <section aria-labelledby="numbers-title" className={CARD}>
      <h3 id="numbers-title" className={CARD_TITLE}>
        Pollution numbers
      </h3>
      <p className={`text-sm ${TEXT_BODY}`}>
        {advisory} Main pollutant: {mainPollutant}.
      </p>
      <dl className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Reading label="Fine dust (PM2.5)" value={`${atmosphere.pm25} µg/m³`} />
        <Reading label="Coarse dust (PM10)" value={`${atmosphere.pm10} µg/m³`} />
        <Reading label="Humidity" value={`${atmosphere.humidity}%`} />
        <Reading label="Wind" value={`${atmosphere.windSpeed} km/h`} />
      </dl>
    </section>
  );
}
