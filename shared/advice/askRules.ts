import { AQI } from '../air/thresholds.ts';

export const PROFILES = ['general', 'child', 'elderly', 'asthma', 'athlete'] as const;
export type Profile = (typeof PROFILES)[number];
export type Verdict = 'go' | 'caution' | 'avoid';

/** Hard limits that no AI answer can override. Sensitive groups get stricter cut-offs. */
const LIMITS: Record<Profile, { caution: number; avoid: number }> = {
  general: { caution: AQI.FINE, avoid: AQI.UNHEALTHY },
  child: { caution: AQI.GOOD, avoid: AQI.POOR },
  elderly: { caution: AQI.GOOD, avoid: AQI.POOR },
  asthma: { caution: AQI.GOOD, avoid: AQI.POOR },
  athlete: { caution: AQI.FINE, avoid: AQI.POOR },
};

/** Lets code compare two verdicts. A higher number is a stricter verdict. */
export const VERDICT_RANK: Record<Verdict, number> = { go: 0, caution: 1, avoid: 2 };

export function ruleVerdict(aqi: number, profile: Profile): Verdict {
  const limits = LIMITS[profile];
  if (aqi > limits.avoid) return 'avoid';
  if (aqi > limits.caution) return 'caution';
  return 'go';
}

/** Words that hint at a group, in English and Hindi. The first group that matches wins, so the most protective come first. */
const PROFILE_HINTS: [Profile, RegExp][] = [
  ['asthma', /asthma|lung|breath|copd|\u0926\u092e\u093e|\u0938\u093e\u0902\u0938/i],
  [
    'child',
    /child|\bkids?\b|baby|infant|\bsons?\b|daughter|toddler|\u092c\u091a\u094d\u091a|\u0936\u093f\u0936\u0941/i,
  ],
  [
    'elderly',
    /elder|grand|senior|old (man|woman|age)|\u092c\u0941\u091c\u093c\u0941\u0930\u094d\u0917|\u0926\u093e\u0926|\u0928\u093e\u0928/i,
  ],
  [
    'athlete',
    /\brun|jog|exercis|\bcycl|gym|workout|sprint|marathon|\u0926\u094c\u0921\u093c|\u0915\u0938\u0930\u0924/i,
  ],
];

/** The spoken question is the only clue about who is asking, so use the first group it mentions. */
export function inferProfile(question: string): Profile {
  return PROFILE_HINTS.find(([, pattern]) => pattern.test(question))?.[0] ?? 'general';
}
