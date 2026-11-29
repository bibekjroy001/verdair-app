/** Pure helpers that clean text going into the prompt and shape the model's answer coming out. */
import { sanitizeAndGuardPrompt } from '../../shared/input/security.ts';
import { splitSentences } from './sentences.ts';

/** Home-remedy tips that do not clean the air. The AI sometimes suggests them, so sentences with them are removed. */
const MYTH_TIPS = /bowl of water|hot shower|steam|humidifier|water near|essential oil|salt lamp|houseplant/i;
export function dropMythTips(text: string): string {
  const kept = splitSentences(text).filter((sentence) => !MYTH_TIPS.test(sentence));
  return kept.length ? kept.join(' ') : text;
}

export const firstSentences = (text: string, count: number) => splitSentences(text).slice(0, count).join(' ');

/** Cuts a long text at the last full stop that fits. If there is none, it cuts at the limit. */
export function trimToSentence(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const cut = text.slice(0, maxChars);
  return cut.slice(0, Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('.')) + 1) || cut;
}

/** The input cleaner writes quotes as HTML codes. We turn them back so the model reads normal text. */
export const restoreQuotes = (text: string) => text.replace(/&#x27;/g, "'").replace(/&quot;/g, '"');

/** Text or a number from the request or the model, cleaned for use in a prompt. Anything unsafe becomes an empty string. */
export function cleanText(value: unknown, maxChars: number): string {
  const text = typeof value === 'string' || typeof value === 'number' ? String(value) : '';
  const scan = sanitizeAndGuardPrompt(text, maxChars);
  return scan.isSafe ? restoreQuotes(scan.sanitizedText).trim() : '';
}
