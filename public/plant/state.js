// Holds the smoothed numbers (wind, droop, curl) that the frame loop moves towards the active weather scene.
import { WEATHER_REGIMES } from './regimes/index.js';

/** Visitors who ask for less motion get gentler wind, no rain patter and slower particles. */
export const MOTION = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.3 : 1;

const firstRegime = WEATHER_REGIMES[0];

/** Marks geometry that has never been built, so the first frame always counts as "moved". */
const NEVER_BUILT = Number.NEGATIVE_INFINITY;

/** Smoothed values the animation loop eases towards the active regime. */
export const state = {
  droop: firstRegime.plant.droop,
  curl: firstRegime.plant.curl,
  stalkDroop: firstRegime.plant.stalkDroop,
  windAmp: firstRegime.wind.amp * MOTION,
  windPeriod: firstRegime.wind.period,
  gustBias: firstRegime.wind.gustBias * MOTION,
  flutterFreq: firstRegime.wind.flutterFreq,
  flutterAmp: firstRegime.wind.flutterAmp * MOTION,
  torsionAmp: firstRegime.wind.torsionAmp * MOTION,
  rainPatter: firstRegime.wind.rainPatter * MOTION,
  builtDroop: NEVER_BUILT,
  builtCurl: NEVER_BUILT,
  builtStalkDroop: NEVER_BUILT,
  builtDropletWet: NEVER_BUILT,
};
