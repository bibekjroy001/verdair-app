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
