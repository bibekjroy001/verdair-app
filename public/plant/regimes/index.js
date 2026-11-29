// The eight weather scenes, in the order the app sends their index (see shared/plant/plantRegime.ts).
//
// Every scene has the same four groups of settings:
//   scene      background, fog, light colours and strengths, and the CSS vignette behind the canvas
//   plant      how leaves, stalks and pot look (tint, dust, soot, frost, wetness) and how far they droop and curl
//   wind       how fast and how hard the leaves sway and flutter
//   particles  floating specks (color, size, opacity, vx and vy drift) and the kind of streaks: none, rain or dust
import { morningSmog } from './morningSmog.js';
import { clearBreeze } from './clearBreeze.js';
import { heavyFog } from './heavyFog.js';
import { smokyHaze } from './smokyHaze.js';
import { dustStorm } from './dustStorm.js';
import { freshRain } from './freshRain.js';
import { freezingFrost } from './freezingFrost.js';
import { summerHeat } from './summerHeat.js';

export const WEATHER_REGIMES = [
  morningSmog,
  clearBreeze,
  heavyFog,
  smokyHaze,
  dustStorm,
  freshRain,
  freezingFrost,
  summerHeat,
];
