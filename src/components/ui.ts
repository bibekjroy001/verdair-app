// Shared Tailwind class strings, so the same look is written once.

export const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500';
export const SOFT_BORDER = 'border border-black/[0.08]';

export const CARD = `rounded-2xl bg-white/90 ${SOFT_BORDER} p-4`;
export const CARD_TITLE = 'text-sm font-semibold text-emerald-800 mb-1';
export const TILE = 'rounded-xl p-2.5';
/** A raised surface such as a dialog or a dropdown. The caller sets the background. */
export const RAISED = `rounded-2xl ${SOFT_BORDER} shadow-xl`;
export const CONTENT_COLUMN = 'w-full max-w-xl mx-auto px-4';

// Text colours from strongest to quietest. All have at least 4.5:1 contrast on the white cards and the cream page.
// The app is light only.
export const TEXT_HEADING = 'text-zinc-900';
export const TEXT_STRONG = 'text-zinc-800';
export const TEXT_BODY = 'text-zinc-700';
export const TEXT_MUTED = 'text-zinc-700';
export const TEXT_SUBTLE = 'text-zinc-600';

/** Buttons are at least 44 px tall so they are easy to hit on a phone. */
export const TOUCH = 'min-h-11 min-w-11';
export const UNDERLINED = 'underline underline-offset-2 rounded';
export const PILL_BUTTON = `${TOUCH} rounded-full text-sm font-semibold ${TEXT_STRONG} bg-zinc-100 hover:bg-zinc-200 ${FOCUS}`;
export const DARK_BUTTON = `${TOUCH} px-4 rounded-full text-sm font-semibold bg-zinc-900 text-white ${FOCUS}`;
