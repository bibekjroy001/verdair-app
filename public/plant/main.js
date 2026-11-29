// Entry point of the plant page: loads every module below, compiles the shaders and starts the frame loop.
//
// Module map (plain ES modules loaded by weather-plant-lab.html):
//   guard.js        sends a direct visit back to the app    loader.js       shows a message if WebGL fails
//   stage.js        renderer, camera, lights, clock         world.js        builds the pot, plant and particles
//   pot.js          terracotta pot and soil                 plant.js        stems and leaves (droplets.js: water beads)
//   stalk.js        stalk geometry and leaf anchor          leaf.js         leaf surface shape and shader material
//   stems.js        per-frame wind, spring and rain motion  tap.js          taps on leaves kick the stems
//   blend.js        eases lighting and surfaces to a regime state.js        smoothed values shared by the loop
//   regime.js       active regime index                     regimes/        the eight weather scenes
//   messages.js     postMessage link to the embedding app   animate.js      frame loop
//   fog.js, particles.js   weather effects                  textures.js, leafTextures.js   canvas-drawn textures
//   leafShader.js, potShader.js, noiseGlsl.js   GLSL code that adds weather (wet, dust, frost) to leaf and pot colours
import { animate } from './animate.js';
import { camera, renderer, scene } from './stage.js';
import './world.js';
import './tap.js';
import './messages.js';

// Linking the leaf shaders on the main thread blocks the page for hundreds of ms; compile them in parallel first.
try {
  await renderer.compileAsync(scene, camera);
} catch {
  // the first frame compiles them instead
}
animate();
