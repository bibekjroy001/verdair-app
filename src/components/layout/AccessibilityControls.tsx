import { useEffect } from 'react';
import { usePreference } from '../../hooks/usePreference.ts';
import { FOCUS, TEXT_STRONG, TOUCH } from '../ui.ts';

const TOGGLE = `${TOUCH} px-4 rounded-full text-sm font-semibold ${TEXT_STRONG} border border-black/[0.08] bg-white/90 aria-pressed:bg-zinc-900 aria-pressed:text-white ${FOCUS}`;

interface ToggleProps {
  label: string;
  hint: string;
  isOn: boolean;
  onToggle: () => void;
}

function Toggle({ label, hint, isOn, onToggle }: ToggleProps) {
  return (
    <button type="button" aria-pressed={isOn} title={hint} onClick={onToggle} className={TOGGLE}>
      {label}
    </button>
  );
}

/** Mirrors the high-contrast choice onto <html>, where index.css reads it. */
function useContrastAttribute(isOn: boolean) {
  useEffect(() => {
    if (isOn) document.documentElement.dataset.contrast = 'high';
    else delete document.documentElement.dataset.contrast;
  }, [isOn]);
}

/** Simple answers is sent with each spoken question. */
export function AccessibilityControls() {
  const [highContrast, toggleContrast] = usePreference('highContrast');
  const [simpleAnswers, toggleSimple] = usePreference('simpleAnswers');
  useContrastAttribute(highContrast);

  return (
    <div
      role="group"
      aria-label="Display and language options"
      className="max-w-4xl mx-auto flex justify-end gap-2 pt-2"
    >
      <Toggle
        label="High contrast"
        hint="Black text, solid white background and strong borders"
        isOn={highContrast}
        onToggle={toggleContrast}
      />
      <Toggle
        label="Simple answers"
        hint="Spoken answers use short, everyday words"
        isOn={simpleAnswers}
        onToggle={toggleSimple}
      />
    </div>
  );
}
