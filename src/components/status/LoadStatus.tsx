import type { LoadFailure } from '../../hooks/useLiveAir.ts';
import { DARK_BUTTON, TEXT_STRONG } from '../ui.ts';

interface Props {
  failure: LoadFailure | null;
  placeName?: string;
  onRetry?: () => void;
}

const RETRY_BUTTON = `mt-3 ${DARK_BUTTON}`;

function failureText(failure: LoadFailure, placeName?: string): string {
  if (failure.kind === 'down') return `Live air data isn't available for ${placeName ?? 'this place'} right now.`;
  const seconds = failure.retryAfter;
  return `Too many requests. Please wait ${seconds} ${seconds === 1 ? 'second' : 'seconds'} and try again.`;
}

/** Until the readings load, this heading is the page's only h1; StatusHeader takes over afterwards. */
const PAGE_HEADING = <h1 className="sr-only">Verdair air quality</h1>;

export function LoadStatus({ failure, placeName, onRetry }: Props) {
  if (!failure)
    return (
      <>
        {PAGE_HEADING}
        <p role="status" className="sr-only">
          Reading the air around you
        </p>
      </>
    );
  return (
    <div className="mt-8 px-4 text-center max-w-xl">
      {PAGE_HEADING}
      <p role="alert" className={`text-lg ${TEXT_STRONG}`}>
        {failureText(failure, placeName)}
      </p>
      {onRetry && (
        <button type="button" onClick={onRetry} className={RETRY_BUTTON}>
          Try again
        </button>
      )}
    </div>
  );
}
