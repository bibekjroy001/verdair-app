import { useCallback, useState } from 'react';

const KEY = 'aeroguard_lifestyle';

const read = (): string => {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
};

/** What the person told the plant about their day. Stored only in this browser. */
export function useLifestyle(): [string, (next: string) => void] {
  const [value, setValue] = useState(read);
  const set = useCallback((next: string) => {
    setValue(next);
    try {
      if (next) localStorage.setItem(KEY, next);
      else localStorage.removeItem(KEY);
    } catch {
      // storage blocked: the profile lasts until the page closes
    }
  }, []);
  return [value, set];
}