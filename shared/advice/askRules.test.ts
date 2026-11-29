import { describe, expect, it } from 'vitest';
import { inferProfile, ruleVerdict } from './askRules.ts';

describe('ask the air', () => {
  it('uses stricter limits for sensitive groups', () => {
    expect(ruleVerdict(120, 'general')).toBe('caution');
    expect(ruleVerdict(120, 'child')).toBe('caution');
    expect(ruleVerdict(160, 'asthma')).toBe('avoid');
    expect(ruleVerdict(160, 'general')).toBe('caution');
    expect(ruleVerdict(30, 'athlete')).toBe('go');
  });

  // Each row is the verdict one step below, at, and one step above each limit. The caution and avoid limits are > comparisons.
  it.each([
    ['general', 100, 'go'],
    ['general', 101, 'caution'],
    ['general', 200, 'caution'],
    ['general', 201, 'avoid'],
    ['child', 50, 'go'],
    ['child', 51, 'caution'],
    ['child', 150, 'caution'],
    ['child', 151, 'avoid'],
    ['elderly', 50, 'go'],
    ['elderly', 51, 'caution'],
    ['elderly', 150, 'caution'],
    ['elderly', 151, 'avoid'],
    ['asthma', 50, 'go'],
    ['asthma', 51, 'caution'],
    ['asthma', 150, 'caution'],
    ['asthma', 151, 'avoid'],
    ['athlete', 100, 'go'],
    ['athlete', 101, 'caution'],
    ['athlete', 150, 'caution'],
    ['athlete', 151, 'avoid'],
  ] as const)('%s at AQI %d is %s', (profile, aqi, verdict) => {
    expect(ruleVerdict(aqi, profile)).toBe(verdict);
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
    for (const question of [
      'How is the air this winter season?',
      'Which person should I ask?',
      'Is recycling worth it?',
      'Does smoke hurt my kidney?',
    ]) {
      expect(inferProfile(question), question).toBe('general');
    }
  });
});
