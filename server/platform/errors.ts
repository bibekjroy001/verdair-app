/** The message of something that was thrown. If it is not an Error (for example a string), it is turned into text as it is. */
export const errorMessage = (err: unknown): string => (err instanceof Error ? err.message : String(err));
