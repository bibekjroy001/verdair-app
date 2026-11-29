/** Display and language choices that a visitor makes once and expects to keep. Stored only in this browser. */
export type PreferenceKey = 'highContrast' | 'simpleAnswers';

const STORAGE_PREFIX = 'verdair_pref_';

export function readPreference(key: PreferenceKey): boolean {
  try {
    return localStorage.getItem(STORAGE_PREFIX + key) === '1';
  } catch {
    return false; // storage is blocked, so the choice lasts only for this visit
  }
}

export function writePreference(key: PreferenceKey, isOn: boolean): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, isOn ? '1' : '0');
  } catch {
    // Nothing to save to; the toggle still works for this visit.
  }
}
