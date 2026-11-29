import { describe, expect, it } from 'vitest';
import { SYSTEM_PROMPT } from './prompts.ts';

describe('SYSTEM_PROMPT', () => {
  it('never lets the model add diseases that RISKS does not list', () => {
    expect(SYSTEM_PROMPT).not.toMatch(/add diseases/i);
    expect(SYSTEM_PROMPT).toContain('add no other disease');
  });
});
