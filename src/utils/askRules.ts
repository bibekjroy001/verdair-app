export const PROFILES = ['general', 'child', 'elderly', 'asthma', 'athlete'] as const;
export type Profile = (typeof PROFILES)[number];
export type Verdict = 'go' | 'caution' | 'avoid';

// Hard limits that no AI answer can override. Sensitive groups get stricter cut-offs.
const LIMITS: Record<Profile, { caution: number; avoid: number }> = {
  general: { caution: 100, avoid: 200 },
  child: { caution: 50, avoid: 150 },
  elderly: { caution: 50, avoid: 150 },
  asthma: { caution: 50, avoid: 150 },
  athlete: { caution: 100, avoid: 150 },
};

export const RANK: Record<Verdict, number> = { go: 0, caution: 1, avoid: 2 };

export function ruleVerdict(aqi: number, profile: Profile): Verdict {
  const l = LIMITS[profile];
  return aqi > l.avoid ? 'avoid' : aqi > l.caution ? 'caution' : 'go';
}

const PROFILE_HINTS: [Profile, RegExp][] = [
  ['asthma', /asthma|lung|breath|copd|\u0926\u092e\u093e|\u0938\u093e\u0902\u0938/i],
  ['child', /child|\bkids?\b|baby|infant|\bsons?\b|daughter|toddler|\u092c\u091a\u094d\u091a|\u0936\u093f\u0936\u0941/i],
  ['elderly', /elder|grand|senior|old (man|woman|age)|\u092c\u0941\u091c\u093c\u0941\u0930\u094d\u0917|\u0926\u093e\u0926|\u0928\u093e\u0928/i],
  ['athlete', /\brun|jog|exercis|\bcycl|gym|workout|sprint|marathon|\u0926\u094c\u0921\u093c|\u0915\u0938\u0930\u0924/i],
];

/** The spoken question is the only profile signal, so pick the most protective group it mentions. */
export function inferProfile(question: string): Profile {
  return PROFILE_HINTS.find(([, re]) => re.test(question))?.[0] ?? 'general';
}