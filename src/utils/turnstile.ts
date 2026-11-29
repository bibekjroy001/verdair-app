/** Cloudflare Turnstile: the entry gate a visitor passes once before the app loads any data. */

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

export interface TurnstileOptions {
  sitekey: string;
  action: string;
  theme: 'light';
  callback: (token: string) => void;
  'error-callback': () => void;
  'expired-callback': () => void;
  'timeout-callback': () => void;
}

export interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileOptions) => string;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

/** Empty when Turnstile is not set up, which only happens in local development. */
export const turnstileSiteKey = () => (import.meta.env.VITE_TURNSTILE_SITEKEY as string | undefined) ?? '';

let scriptLoading: Promise<TurnstileApi | null> | null = null;

/** Loads Cloudflare's script once. Resolves to null when it cannot load, so the gate can offer a retry. */
export function loadTurnstile(): Promise<TurnstileApi | null> {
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
