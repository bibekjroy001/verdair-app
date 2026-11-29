// Listens for weather reports from the embedding app and tells it when the plant is ready to show.
import { WEATHER_REGIMES } from './regimes/index.js';
import { blendRegime } from './blend.js';
import { selectRegime } from './regime.js';
import { firstFrame } from './animate.js';

let revealed = false;

/** The first weather report is applied at once and reveals the plant, so no made-up scene is ever visible. */
function reveal(regime) {
  blendRegime(regime, 1);
  revealed = true;
  firstFrame.then(() => {
    document.body.classList.add('ready');
    // Two animation frames give the browser time to paint the canvas before the app is told.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => window.parent.postMessage({ type: 'PLANT_READY' }, window.location.origin)),
    );
  });
}

function clampRegimeIndex(value) {
  return Math.max(0, Math.min(WEATHER_REGIMES.length - 1, Math.round(value)));
}

window.addEventListener('message', (event) => {
  if (event.origin !== window.location.origin || event.source !== window.parent) return;
  if (event.data?.type !== 'SET_REGIME' || typeof event.data.regimeIndex !== 'number') return;
  const index = clampRegimeIndex(event.data.regimeIndex);
  selectRegime(index);
  if (!revealed) reveal(WEATHER_REGIMES[index]);
});
