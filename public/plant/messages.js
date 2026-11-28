import { WEATHER_REGIMES } from './regimes/index.js';
import { blendRegime } from './blend.js';
import { selectRegime } from './regime.js';
import { firstFrame } from './animate.js';

let shown = false;

/** The first weather report is applied at once and reveals the plant, so no made-up scene is ever visible. */
function reveal(regime) {
  blendRegime(regime, 1);
  shown = true;
  firstFrame.then(() => {
    document.body.classList.add('ready');
    requestAnimationFrame(() => requestAnimationFrame(() => window.parent.postMessage({ type: 'PLANT_READY' }, window.location.origin)));
  });
}

window.addEventListener('message', (event) => {
  if (event.origin !== window.location.origin || event.source !== window.parent) return;
  if (event.data?.type !== 'SET_REGIME' || typeof event.data.regimeIndex !== 'number') return;
  const index = Math.max(0, Math.min(WEATHER_REGIMES.length - 1, Math.round(event.data.regimeIndex)));
  selectRegime(index);
  if (!shown) reveal(WEATHER_REGIMES[index]);
});
