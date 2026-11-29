import { useCallback, useEffect, useState, type RefObject } from 'react';
import { loadTurnstile, turnstileSiteKey, type TurnstileApi } from '../utils/turnstile.ts';

export type GateState = 'checking' | 'challenge' | 'verifying' | 'passed' | 'failed';

/** Must match GATE_ACTION on the server, which refuses tokens made for anything else. */
const GATE_ACTION = 'gate';

async function hasPass(): Promise<boolean> {
  try {
    const response = await fetch('/api/session/status', { credentials: 'same-origin' });
    return response.ok && (await response.json()).human === true;
  } catch {
    return false;
  }
}

async function exchangeToken(token: string): Promise<boolean> {
  try {
    const response = await fetch('/api/session/verify', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

function renderChallenge(api: TurnstileApi, slot: HTMLElement, setState: (state: GateState) => void): string {
  return api.render(slot, {
    sitekey: turnstileSiteKey(),
    action: GATE_ACTION,
    theme: 'light',
    callback: (token) => {
      setState('verifying');
      void exchangeToken(token).then((ok) => setState(ok ? 'passed' : 'failed'));
    },
    'error-callback': () => setState('failed'),
    'expired-callback': () => setState('failed'),
    'timeout-callback': () => setState('failed'),
  });
}

/** Renders the widget while a challenge is due, and removes it again when the state moves on. */
function useChallengeWidget(
  slot: RefObject<HTMLElement | null>,
  state: GateState,
  attempt: number,
  setState: (state: GateState) => void,
) {
  useEffect(() => {
    if (state !== 'challenge' || !slot.current) return;
    const container = slot.current;
    let widgetId = '';
    let api: TurnstileApi | null = null;
    // The script loads asynchronously; a run that was already cleaned up must not render a second widget.
    let isCancelled = false;
    void loadTurnstile().then((loaded) => {
      if (isCancelled) return;
      api = loaded;
      if (!loaded) return setState('failed');
      widgetId = renderChallenge(loaded, container, setState);
    });
    return () => {
      isCancelled = true;
      if (api && widgetId) api.remove(widgetId);
    };
  }, [state, attempt, slot, setState]);
}

/** Shows the Turnstile widget in `slot` until the server has issued a pass. Nothing else in the app runs before that. */
export function useHumanGate(slot: RefObject<HTMLElement | null>) {
  const [state, setState] = useState<GateState>('checking');
  const [attempt, setAttempt] = useState(0);
  useChallengeWidget(slot, state, attempt, setState);

  useEffect(() => {
    void hasPass().then((ok) => setState(ok ? 'passed' : 'challenge'));
  }, []);

  const retry = useCallback(() => {
    setAttempt((count) => count + 1);
    setState('challenge');
  }, []);

  return { state, retry };
}
