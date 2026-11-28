import { camera, clock, renderer, scene } from './stage.js';
import { WEATHER_REGIMES } from './regimes/index.js';
import { active } from './regime.js';
import { blendRegime, refreshGeometry } from './blend.js';
import { updateFog } from './fog.js';
import { stepStems } from './stems.js';
import { weatherParticles } from './world.js';
import { MOTION } from './state.js';

const EASE_SPEED = 4.2;
const MAX_FRAME_SECONDS = 0.05;

let markFirstFrame;
/** Resolves once the first frame is on the canvas, so the plant is never revealed blank. */
export const firstFrame = new Promise((resolve) => (markFirstFrame = resolve));

export function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), MAX_FRAME_SECONDS);
  const t = clock.getElapsedTime();
  const rate = 1 - Math.exp(-delta * EASE_SPEED);

  const target = WEATHER_REGIMES[active.index];
  blendRegime(target, rate);
  updateFog(target.id, rate, t);
  refreshGeometry();
  stepStems(delta, t);
  weatherParticles.update(delta * MOTION, t, target.particles);
  renderer.render(scene, camera);
  markFirstFrame();
}
