/** The message of a thrown value, or the fallback when it is not an Error with text. */
export function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

/** DOMException names (such as NotAllowedError) are readable even where the object is not an Error subclass. */
export function errorName(err: unknown): string {
  if (typeof err !== 'object' || err === null || !('name' in err)) return '';
  return typeof err.name === 'string' ? err.name : '';
}
