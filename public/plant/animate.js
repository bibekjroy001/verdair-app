// The frame loop: eases to the active weather scene, moves the plant and draws one frame.
import { LOW_POWER, camera, clock, renderer, scene } from './stage.js';
import { WEATHER_REGIMES } from './regimes/index.js';
import { active } from './regime.js';
import { blendRegime, refreshGeometry } from './blend.js';
import { updateFog } from './fog.js';
import { stepStems } from './stems.js';
import { weatherParticles } from './world.js';
import { MOTION } from './state.js';

const EASE_SPEED = 4.2; // per second; higher settles a regime change faster
// A long pause (for example a hidden tab) must not make the plant jump, so one step is never longer than this.
const MAX_FRAME_SECONDS = 0.05;

let markFirstFrame;
/** Resolves once the first frame is on the canvas, so the plant is never revealed blank. */
export const firstFrame = new Promise((resolve) => (markFirstFrame = resolve));

const LOW_POWER_FRAME_MS = 1000 / 30; // software drawing cannot keep up with 60 fps, so it skips every other frame
let frameId = 0;
let isOnScreen = true;
let lastDrawn = 0;
let firstFrameDrawn = false;

function drawFrame(now) {
  frameId = requestAnimationFrame(drawFrame);
  if (LOW_POWER && now - lastDrawn < LOW_POWER_FRAME_MS) return;
  lastDrawn = now;
  step();
}

/** Nobody sees the plant in a hidden tab or when it is scrolled out of view, so no frames are drawn then. */
function syncLoop(hasFirstFrame) {
  const shouldRun = !hasFirstFrame || (!document.hidden && isOnScreen);
  if (shouldRun && !frameId) frameId = requestAnimationFrame(drawFrame);
  if (!shouldRun && frameId) {
    cancelAnimationFrame(frameId);
    frameId = 0;
  }
}

function step() {
  const delta = Math.min(clock.getDelta(), MAX_FRAME_SECONDS);
  const elapsed = clock.getElapsedTime();
  const rate = 1 - Math.exp(-delta * EASE_SPEED);

  const target = WEATHER_REGIMES[active.index];
  blendRegime(target, rate);
  updateFog(target.id, rate, elapsed);
  refreshGeometry();
  stepStems(delta, elapsed);
  weatherParticles.update(delta * MOTION, elapsed, target.particles);
  renderer.render(scene, camera);
  markFirstFrame();
  firstFrameDrawn = true;
}

export function animate() {
  const sync = () => syncLoop(firstFrameDrawn);
  document.addEventListener('visibilitychange', sync);
  new IntersectionObserver(([entry]) => {
    isOnScreen = entry.isIntersecting;
    sync();
  }).observe(renderer.domElement);
  syncLoop(false);
}
