/**
 * Splits after a full stop, !, ? or the Hindi danda when a space follows.
 * This keeps numbers like "PM2.5" whole, and text with no final full stop is not lost.
 */
export const splitSentences = (text: string): string[] =>
  text
    .trim()
    .split(/(?<=[.!?।])\s+/)
    .filter(Boolean);
