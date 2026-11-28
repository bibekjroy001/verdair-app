export const validCoords = (lat: number, lon: number): boolean => Math.abs(lat) <= 90 && Math.abs(lon) <= 180;

export const MAX_AUDIO_CHARS = 400_000;

const AUDIO_TYPES = new Set(['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/wav', 'audio/mpeg', 'audio/x-m4a', 'audio/aac']);

/** Only audio types the speech model accepts; anything else is refused rather than forwarded. */
export const audioType = (raw: unknown): string | null => {
  const type = String(raw ?? 'audio/webm').split(';')[0].trim().toLowerCase();
  return AUDIO_TYPES.has(type) ? type : null;
};

export const isBase64 = (s: string): boolean => /^[A-Za-z0-9+/]+={0,2}$/.test(s);