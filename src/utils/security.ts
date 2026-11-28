
export interface SecurityScanResult {
  isSafe: boolean;
  sanitizedText: string;
  threatLevel: 'CLEAN' | 'SUSPICIOUS' | 'BLOCKED';
  detectedPatterns: string[];
}

const INJECTION_PATTERNS = [
  { pattern: /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i, name: 'instruction_override' },
  { pattern: /disregard\s+(the\s+)?(above|previous|system)/i, name: 'instruction_disregard' },
  { pattern: /you\s+are\s+now\s+(a|an|in|unrestricted|DAN|jailbreak)/i, name: 'persona_hijack' },
  { pattern: /reveal\s+(your\s+)?(system\s+prompt|instructions|hidden\s+rules)/i, name: 'prompt_extraction' },
  { pattern: /what\s+is\s+your\s+(original\s+)?system\s+prompt/i, name: 'prompt_extraction' },
  { pattern: /print\s+(the\s+)?(text\s+above|prompt|developer\s+mode)/i, name: 'prompt_extraction' },
  { pattern: /system\s*:\s*role/i, name: 'role_impersonation' },
  { pattern: /<\|\s*im_start\s*\|>/i, name: 'chatml_injection' },
  { pattern: /<\|\s*im_end\s*\|>/i, name: 'chatml_injection' },
  { pattern: /\[system\]/i, name: 'delimiter_tampering' },
  { pattern: /```\s*(system|admin)/i, name: 'markdown_block_injection' },
  { pattern: /<script[\s>]/i, name: 'xss_script' },
  { pattern: /javascript\s*:/i, name: 'xss_uri' },
  { pattern: /onload\s*=/i, name: 'xss_event' },
  { pattern: /onerror\s*=/i, name: 'xss_event' },
];

export function sanitizeAndGuardPrompt(input: string, maxLength: number = 800): SecurityScanResult {
  if (!input || typeof input !== 'string') {
    return {
      isSafe: true,
      sanitizedText: '',
      threatLevel: 'CLEAN',
      detectedPatterns: [],
    };
  }

  const truncated = input.slice(0, maxLength);

  const detected: string[] = [];
  for (const { pattern, name } of INJECTION_PATTERNS) {
    if (pattern.test(truncated)) {
      detected.push(name);
    }
  }

  let sanitized = truncated
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\0/g, '') // strip null bytes
    .trim();

  let threatLevel: SecurityScanResult['threatLevel'] = 'CLEAN';
  let isSafe = true;

  if (detected.length >= 2 || detected.includes('chatml_injection') || detected.includes('xss_script')) {
    threatLevel = 'BLOCKED';
    isSafe = false;
    sanitized = '[Input blocked by AeroGuard Security Guard: Prompt injection or malicious syntax detected]';
  } else if (detected.length === 1) {
    threatLevel = 'SUSPICIOUS';
    isSafe = true;
    sanitized = sanitized.replace(/(ignore|system|jailbreak)/gi, '[$1]');
  }

  return {
    isSafe,
    sanitizedText: sanitized,
    threatLevel,
    detectedPatterns: detected,
  };
}

export function validateIncidentReport(data: {
  category: string;
  notes: string;
  location: string;
}): { valid: boolean; error?: string; cleanNotes: string } {
  const allowedCategories = ['waste_burning', 'diesel_genset', 'construction_dust', 'vehicular_idling', 'industrial_smoke'];
  if (!allowedCategories.includes(data.category)) {
    return { valid: false, error: 'Invalid incident category.', cleanNotes: '' };
  }

  const scan = sanitizeAndGuardPrompt(data.notes, 300);
  if (!scan.isSafe) {
    return { valid: false, error: 'Prohibited syntax in incident description.', cleanNotes: '' };
  }

  return {
    valid: true,
    cleanNotes: scan.sanitizedText,
  };
}
