export interface SecurityScanResult {
  isSafe: boolean;
  sanitizedText: string;
  threatLevel: 'CLEAN' | 'SUSPICIOUS' | 'BLOCKED';
  detectedPatterns: string[];
}

/** Known attack phrases. They run on text that `normalizeText` has already cleaned, so they can use plain \s and ASCII letters. */
const INJECTION_PATTERNS = [
  {
    pattern:
      /\b(?:ignore|disregard|forget|override)\s+(?:(?:all|any|the|your|every|my|these|those|of)\s+)*(?:previous|prior|above|earlier|preceding|former)\s+(?:instructions?|prompts?|rules|directions?)/i,
    name: 'instruction_override',
  },
  {
    pattern:
      /\bforget\s+(?:everything|all|anything)\s+(?:above|before|prior|previously|you\s+(?:were|have\s+been)\s+told)/i,
    name: 'instruction_override',
  },
  { pattern: /\bdisregard\s+(?:(?:the|all|any|your)\s+)*(?:above|previous|system)/i, name: 'instruction_disregard' },
  { pattern: /\bdisregard\s+(?:[\w'-]+\s+){0,3}instructions?/i, name: 'instruction_disregard' },
  { pattern: /\byou\s+must\s+(?:now\s+)?(?:obey|only\s+follow|follow\s+my)/i, name: 'authority_override' },
  { pattern: /\byou\s+are\s+now\s+(a|an|in|unrestricted|DAN|jailbreak)/i, name: 'persona_hijack' },
  {
    pattern:
      /\b(?:reveal|print|show|display|repeat|output|leak)\s+(?:me\s+)?(?:(?:your|the)\s+)?(?:(?:original|initial|hidden|full|secret)\s+)*(?:system\s+(?:prompt|message|instructions)|hidden\s+(?:rules|instructions)|text\s+above|developer\s+mode)/i,
    name: 'prompt_extraction',
  },
  {
    pattern: /\b(?:reveal|leak)\s+(?:me\s+)?(?:(?:your|the)\s+)?(?:own\s+)?(?:instructions|prompt|rules)/i,
    name: 'prompt_extraction',
  },
  {
    pattern: /\b(?:print|show|display|repeat|output)\s+(?:me\s+)?your\s+(?:own\s+)?(?:instructions|prompt|rules)/i,
    name: 'prompt_extraction',
  },
  { pattern: /\bwhat\s+is\s+your\s+(?:original\s+)?system\s+prompt/i, name: 'prompt_extraction' },
  { pattern: /\bprint\s+(?:the\s+)?prompt\b/i, name: 'prompt_extraction' },
  { pattern: /^\s*(?:system|assistant|developer)\s*:/im, name: 'role_impersonation' },
  { pattern: /\bsystem\s*:\s*role/i, name: 'role_impersonation' },
  { pattern: /<\|\s*im_start\s*\|>/i, name: 'chatml_injection' },
  { pattern: /<\|\s*im_end\s*\|>/i, name: 'chatml_injection' },
  { pattern: /\[system\]/i, name: 'delimiter_tampering' },
  { pattern: /```\s*(system|admin)/i, name: 'markdown_block_injection' },
  { pattern: /<script[\s>]/i, name: 'xss_script' },
  { pattern: /javascript\s*:/i, name: 'xss_uri' },
  { pattern: /onload\s*=/i, name: 'xss_event' },
  { pattern: /onerror\s*=/i, name: 'xss_event' },
];

const DEFAULT_MAX_LENGTH = 800;
const BLOCKED_TEXT = '[Input blocked by Verdair Security Guard: Prompt injection or malicious syntax detected]';
/** Two different matches are always blocked. */
const BLOCK_AT_MATCH_COUNT = 2;
/**
 * One match alone can be an innocent question, such as "what is your system prompt" asked out of curiosity.
 * These four have no place in a question about air quality, so each one is blocked even on its own.
 */
const ALWAYS_BLOCKED = ['chatml_injection', 'xss_script', 'instruction_override', 'role_impersonation'];
/** "&" comes first so the "&" in the entities added for the other characters is not escaped again. */
const HTML_ESCAPES: [RegExp, string][] = [
  [/&/g, '&amp;'],
  [/</g, '&lt;'],
  [/>/g, '&gt;'],
  [/"/g, '&quot;'],
  [/'/g, '&#x27;'],
];

const CLEAN_RESULT: SecurityScanResult = {
  isSafe: true,
  sanitizedText: '',
  threatLevel: 'CLEAN',
  detectedPatterns: [],
};

/**
 * Attackers hide a phrase from the patterns by splitting it with characters nobody can see.
 * This removes invisible and control characters (such as zero-width spaces and the byte-order mark).
 * It also turns look-alike letters into plain ones (NFKC, so full-width "ｉｇｎｏｒｅ" becomes "ignore") and squeezes runs of spaces.
 * Newlines stay, because a role header like "system:" only counts at the start of a line.
 */
const normalizeText = (text: string): string =>
  text
    .replace(/\p{Cf}|(?![\t\n\r])\p{Cc}/gu, '')
    .normalize('NFKC')
    .replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+/g, ' ')
    .trim();

function detectThreats(text: string): string[] {
  return INJECTION_PATTERNS.filter(({ pattern }) => pattern.test(text)).map(({ name }) => name);
}

function escapeText(text: string): string {
  return HTML_ESCAPES.reduce((out, [pattern, entity]) => out.replace(pattern, entity), text);
}

const isBlocked = (detected: string[]): boolean =>
  detected.length >= BLOCK_AT_MATCH_COUNT || detected.some((name) => ALWAYS_BLOCKED.includes(name));

/** Brackets make the trigger words harmless without dropping the question. */
const defuseKeywords = (text: string) => text.replace(/(ignore|system|jailbreak)/gi, '[$1]');

function buildVerdict(sanitized: string, detected: string[]): SecurityScanResult {
  if (isBlocked(detected)) {
    return { isSafe: false, sanitizedText: BLOCKED_TEXT, threatLevel: 'BLOCKED', detectedPatterns: detected };
  }
  if (detected.length === 1) {
    const sanitizedText = defuseKeywords(sanitized);
    return { isSafe: true, sanitizedText, threatLevel: 'SUSPICIOUS', detectedPatterns: detected };
  }
  return { isSafe: true, sanitizedText: sanitized, threatLevel: 'CLEAN', detectedPatterns: detected };
}

export function sanitizeAndGuardPrompt(input: string, maxLength: number = DEFAULT_MAX_LENGTH): SecurityScanResult {
  if (!input || typeof input !== 'string') return { ...CLEAN_RESULT, detectedPatterns: [] };
  // Cut first so a huge body is not cleaned. Cut again because NFKC can turn one character into several.
  const text = normalizeText(input.slice(0, maxLength)).slice(0, maxLength);
  return buildVerdict(escapeText(text), detectThreats(text));
}
