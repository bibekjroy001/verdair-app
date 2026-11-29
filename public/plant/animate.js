// The frame loop: eases to the active weather scene, moves the plant and draws one frame.
import { camera, clock, renderer, scene } from './stage.js';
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

export function animate() {
  requestAnimationFrame(animate);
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
}
