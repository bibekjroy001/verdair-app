import type { AqiTone } from '../../../shared/advice/airQualityAdvice.ts';
import type { PlantStatePayload } from '../../../shared/types.ts';
import { CONTENT_COLUMN, TEXT_STRONG, TEXT_SUBTLE } from '../ui.ts';

interface StatusHeaderProps {
  plantState: PlantStatePayload;
  aqi: number;
  temperature: number;
  observedAt?: string;
  isLoading: boolean;
  locationName: string;
  condition: string;
  feelsLike?: number;
  headline: { label: string; tone: AqiTone };
  locationNote?: string;
}

const TONE: Record<AqiTone, string> = {
  good: 'text-emerald-800',
  ok: 'text-amber-800',
  bad: 'text-orange-800',
  severe: 'text-red-800',
};

/** Only worth mentioning when the felt temperature is noticeably off. */
const MIN_FEELS_GAP_C = 3;

function feelsLikeNote(temperature: number, feelsLike?: number): string {
  if (feelsLike == null || Math.abs(feelsLike - temperature) < MIN_FEELS_GAP_C) return '';
  return ` (feels ${Math.round(feelsLike)}°C)`;
}

function updatedNote(isLoading: boolean, observedAt?: string): string {
  if (isLoading) return 'Updating…';
  const localTime = observedAt?.slice(11, 16);
  return localTime ? `As of ${localTime} local time` : '';
}

export function StatusHeader(props: StatusHeaderProps) {
  const { plantState, aqi, temperature, observedAt, isLoading, locationName, condition, feelsLike, headline } = props;
  const { locationNote } = props;
  const { label, tone } = headline;

  return (
    <section aria-label="Air quality now" className={`${CONTENT_COLUMN} mt-6 text-center`}>
      <p className={`text-sm font-medium ${TEXT_SUBTLE}`}>
        {locationName}
        {locationNote && <span className="font-normal"> &middot; {locationNote}</span>}
      </p>
      <h1 className={`mt-1 text-5xl font-bold tracking-tight ${TONE[tone]}`}>
        <span className="sr-only">{locationName}:</span> {label}
      </h1>
      <p className={`mt-3 text-lg leading-snug ${TEXT_STRONG}`} aria-live="polite">
        {plantState.sentence}
      </p>
      <p className={`mt-3 text-sm ${TEXT_SUBTLE}`} aria-live="polite">
        AQI {aqi} &middot; {Math.round(temperature)}&deg;C{feelsLikeNote(temperature, feelsLike)} &middot; {condition}{' '}
        &middot; {updatedNote(isLoading, observedAt)}
      </p>
    </section>
  );
}
