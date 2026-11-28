import { describe, expect, it } from 'vitest';
import { inferProfile, ruleVerdict } from '../utils/askRules';

describe('ask the air', () => {
  it('uses stricter limits for sensitive groups', () => {
    expect(ruleVerdict(120, 'general')).toBe('caution');
    expect(ruleVerdict(120, 'child')).toBe('caution');
    expect(ruleVerdict(160, 'asthma')).toBe('avoid');
    expect(ruleVerdict(160, 'general')).toBe('caution');
    expect(ruleVerdict(30, 'athlete')).toBe('go');
  });

  it('picks the profile from the spoken question', () => {
    expect(inferProfile('Can my kids play outside?')).toBe('child');
    expect(inferProfile('My father has asthma, can he walk?')).toBe('asthma');
    expect(inferProfile('Can I go for a run?')).toBe('athlete');
    expect(inferProfile('Should I open the window?')).toBe('general');
  });

  it('recognises the family words it means', () => {
    expect(inferProfile('Can my son play outside?')).toBe('child');
    expect(inferProfile('Is it fine for my kid?')).toBe('child');
    expect(inferProfile('I like to cycle to work')).toBe('athlete');
  });

  it('does not mistake ordinary words for a vulnerable group', () => {
    for (const question of ['How is the air this winter season?', 'Which person should I ask?', 'Is recycling worth it?', 'Does smoke hurt my kidney?']) {
      expect(inferProfile(question), question).toBe('general');
    }
  });
});
