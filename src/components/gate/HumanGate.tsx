import { useRef, type ReactNode } from 'react';
import { useHumanGate, type GateState } from '../../hooks/useHumanGate.ts';
import { CARD, DARK_BUTTON, TEXT_BODY, TEXT_HEADING } from '../ui.ts';

const STATUS: Record<GateState, string> = {
  checking: 'Checking your connection…',
  challenge: 'Please confirm you are human to open Verdair.',
  verifying: 'Verifying…',
  passed: '',
  failed: 'The check did not pass. Please try again.',
};

/** The app, including every data request it makes, only mounts after the visitor has passed the Turnstile check. */
export function HumanGate({ children }: { children: ReactNode }) {
  const slot = useRef<HTMLDivElement>(null);
  const { state, retry } = useHumanGate(slot);
  if (state === 'passed') return children;

  return (
    <main className="min-h-screen flex items-center justify-center px-4 bg-stone-50">
      <section aria-labelledby="gate-title" className={`${CARD} w-full max-w-sm text-center space-y-4`}>
        <h1 id="gate-title" className={`text-2xl font-bold ${TEXT_HEADING}`}>
          Verdair
        </h1>
        <p aria-live="polite" className={`text-base ${TEXT_BODY}`}>
          {STATUS[state]}
        </p>
        <div ref={slot} className="flex justify-center min-h-16" />
        {state === 'failed' && (
          <button type="button" onClick={retry} className={DARK_BUTTON}>
            Try again
          </button>
        )}
      </section>
    </main>
  );
}
