interface Props {
  failed: boolean;
  placeName?: string;
  onRetry?: () => void;
}

const RETRY_STYLE = 'mt-3 px-4 py-2 rounded-full text-sm font-semibold bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500';

export function LoadStatus({ failed, placeName, onRetry }: Props) {
  return (
    <div role="status" className={failed ? 'mt-8 px-4 text-center max-w-xl' : 'sr-only'}>
      <p className="text-lg text-zinc-800 dark:text-zinc-100">
        {failed ? `Live air data isn't available for ${placeName ?? 'this place'} right now.` : 'Reading the air around you'}
      </p>
      {failed && onRetry && (
        <button type="button" onClick={onRetry} className={RETRY_STYLE}>
          Try again
        </button>
      )}
    </div>
  );
}
