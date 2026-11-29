/** Cloudflare Turnstile: a challenge that proves a person is asking before costly or public-write calls. */

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const TOKEN_HEADER = 'X-Turnstile-Token';
/** How long a visitor gets to finish a challenge that needs interaction. */
const CHALLENGE_TIMEOUT_MS = 60_000;

interface TurnstileApi {
  render: (container: HTMLElement, options: Record<string, unknown>) => string;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const siteKey = () => import.meta.env.VITE_TURNSTILE_SITEKEY as string | undefined;

let scriptLoading: Promise<TurnstileApi | null> | null = null;

function loadScript(): Promise<TurnstileApi | null> {
  scriptLoading ??= new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve(window.turnstile ?? null);
    script.onerror = () => {
      scriptLoading = null; // allow a retry on the next call
      resolve(null);
    };
    document.head.append(script);
  });
  return scriptLoading;
}

/** A fixed corner slot for the widget. It stays empty unless Cloudflare needs the visitor to click. */
function createSlot(): HTMLElement {
  const slot = document.createElement('div');
  slot.style.cssText = 'position:fixed;bottom:1rem;left:50%;transform:translateX(-50%);z-index:60';
  document.body.append(slot);
  return slot;
}

/** Runs one challenge and returns its single-use token, or null when it fails, times out or is not set up. */
export async function getHumanToken(): Promise<string | null> {
  const sitekey = siteKey();
  if (!sitekey) return null;
  const api = await loadScript();
  if (!api) return null;
  const slot = createSlot();
  return new Promise<string | null>((resolve) => {
    let widgetId = '';
    const finish = (token: string | null) => {
      clearTimeout(timer);
      if (widgetId) api.remove(widgetId);
      slot.remove();
      resolve(token);
    };
    const timer = setTimeout(() => finish(null), CHALLENGE_TIMEOUT_MS);
    widgetId = api.render(slot, {
      sitekey,
      appearance: 'interaction-only',
      callback: (token: string) => finish(token),
      'error-callback': () => finish(null),
      'timeout-callback': () => finish(null),
    });
  });
}

/** The request header that carries a fresh token, or nothing when Turnstile is not set up. */
export async function humanHeaders(): Promise<Record<string, string>> {
  const token = await getHumanToken();
  return token ? { [TOKEN_HEADER]: token } : {};
}
