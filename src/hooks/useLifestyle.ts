import { useCallback, useState } from 'react';

const STORAGE_KEY = 'verdair_lifestyle';

function readStoredLifestyle(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

/** What the person told the plant about their day. Stored only in this browser. */
export function useLifestyle() {
  const [lifestyle, setLifestyleState] = useState(readStoredLifestyle);

  const setLifestyle = useCallback((next: string) => {
    setLifestyleState(next);
    try {
      if (next) localStorage.setItem(STORAGE_KEY, next);
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Storage is blocked, so the text only lasts until the page closes.
    }
  }, []);

  return { lifestyle, setLifestyle };
}
