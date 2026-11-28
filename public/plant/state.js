import { WEATHER_REGIMES } from './regimes/index.js';

/** Visitors who ask for less motion get gentler wind, no rain patter and slower particles. */
export const MOTION = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.3 : 1;

const first = WEATHER_REGIMES[0];

/** Smoothed values the animation loop eases towards the active regime. */
export const state = {
  droop: first.plant.droop,
  curl: first.plant.curl,
  stalkDroop: first.plant.stalkDroop,
  windAmp: first.wind.amp * MOTION,
  windPeriod: first.wind.period,
  gustBias: first.wind.gustBias * MOTION,
  flutterFreq: first.wind.flutterFreq,
  flutterAmp: first.wind.flutterAmp * MOTION,
  torsionAmp: first.wind.torsionAmp * MOTION,
  rainPatter: first.wind.rainPatter * MOTION,
  lastGeomDroop: -999,
  lastGeomCurl: -999,
  lastGeomStalk: -999,
  lastDropletWet: -999,
};
