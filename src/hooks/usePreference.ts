import { useCallback, useState } from 'react';
import { readPreference, writePreference, type PreferenceKey } from '../utils/preferences.ts';

/** A saved on/off choice: its current value and a function that flips and saves it. */
export function usePreference(key: PreferenceKey): [boolean, () => void] {
  const [isOn, setIsOn] = useState(() => readPreference(key));
  const toggle = useCallback(() => {
    setIsOn((current) => {
      writePreference(key, !current);
      return !current;
    });
  }, [key]);
  return [isOn, toggle];
}
