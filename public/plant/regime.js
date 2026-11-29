// Remembers which weather scene is on screen and tells the embedding app when it changes.
import { WEATHER_REGIMES } from './regimes/index.js';

/** The regime on screen. It only ever changes when the page that embeds the plant reports new weather. */
export const active = { index: 0 };

const backdrop = document.getElementById('studio-backdrop');

export function selectRegime(index) {
  const regime = WEATHER_REGIMES[index];
  if (!regime) return;
  active.index = index;
  backdrop.style.background = regime.scene.vignette;
  window.parent.postMessage({ type: 'REGIME_BG', bg: regime.scene.bg }, window.location.origin);
}
