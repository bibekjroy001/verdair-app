import type { LoadFailure } from '../../hooks/useLiveAir.ts';
import { DARK_BUTTON, TEXT_STRONG } from '../ui.ts';

interface Props {
  failure: LoadFailure | null;
  placeName?: string;
  onRetry?: () => void;
}

const RETRY_BUTTON = `mt-3 ${DARK_BUTTON}`;

function failureText(failure: LoadFailure, placeName?: string): string {
  if (failure.kind === 'session') return 'Your visit check has expired. Reload the page to continue.';
  if (failure.kind === 'down') return `Live air data isn't available for ${placeName ?? 'this place'} right now.`;
  const seconds = failure.retryAfter;
  return `Too many requests. Please wait ${seconds} ${seconds === 1 ? 'second' : 'seconds'} and try again.`;
}

/** An expired pass needs a fresh page load; any other failure can simply be tried again. */
function Action({ failure, onRetry }: Pick<Props, 'failure' | 'onRetry'>) {
  if (failure?.kind === 'session')
    return (
      <button type="button" onClick={() => window.location.reload()} className={RETRY_BUTTON}>
        Reload page
      </button>
    );
  if (!onRetry) return null;
  return (
    <button type="button" onClick={onRetry} className={RETRY_BUTTON}>
      Try again
    </button>
  );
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
      <Action failure={failure} onRetry={onRetry} />
    </div>
  );
}
