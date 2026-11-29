// Eases lighting, leaf and pot looks, and wind numbers towards the active weather scene (regime).
import * as THREE from 'three';
import { hemiLight, renderer, rimLight, scene, shadowPlaneMat, sunLight } from './stage.js';
import { contactShadowMat } from './pot.js';
import { leafUniforms, updateLeafGeometry } from './leaf.js';
import { stemMat, updateStalkMesh } from './stalk.js';
import { potUniforms } from './potShader.js';
import { updateLeafDroplets } from './droplets.js';
import { plantObj, potObj } from './world.js';
import { MOTION, state } from './state.js';

// [shader uniform, regime.plant key] pairs eased on the shared leaf material
const LEAF_UNIFORM_KEYS = [
  ['uChlorosis', 'chlorosis'],
  ['uSoot', 'soot'],
  ['uDust', 'dust'],
  ['uFrost', 'frost'],
  ['uHeatBleach', 'heatBleach'],
  ['uWet', 'wet'],
];
const LEAF_SURFACE_KEYS = ['roughness', 'clearcoat', 'clearcoatRoughness', 'sheen'];
// [state key, regime.wind key, reduced-motion scale]
const WIND_BLEND = [
  ['windAmp', 'amp', MOTION],
  ['windPeriod', 'period', 1],
  ['gustBias', 'gustBias', MOTION],
  ['flutterFreq', 'flutterFreq', 1],
  ['flutterAmp', 'flutterAmp', MOTION],
  ['torsionAmp', 'torsionAmp', MOTION],
  ['rainPatter', 'rainPatter', MOTION],
];

/** Frost on the plant above this level shows rime on the pot rim, up to RIM_FROST_OPACITY. */
const RIM_FROST_THRESHOLD = 0.2;
const RIM_FROST_OPACITY = 0.9;
const RIM_FROST_VISIBLE_OPACITY = 0.015;

// Droop, curl and wetness changes smaller than these are invisible, so the geometry is not rebuilt for them.
const GEOMETRY_CHANGE_THRESHOLD = 0.0006;
const WET_CHANGE_THRESHOLD = 0.002;

const scratchColor = new THREE.Color();
const scratchVector = new THREE.Vector3();

/** Moves a number a fraction (`rate`) of the way towards its target. */
const ease = (object, key, to, rate) => {
  object[key] += (to - object[key]) * rate;
};
/** Moves a colour a fraction (`rate`) of the way towards a hex colour. */
const tint = (color, hex, rate) => {
  color.lerp(scratchColor.set(hex), rate);
};

function blendLighting(lighting, rate) {
  tint(scene.background, lighting.bg, rate);
  tint(scene.fog.color, lighting.fog, rate);
  ease(scene.fog, 'density', lighting.fogDensity, rate);
  ease(renderer, 'toneMappingExposure', lighting.exposure, rate);
  ease(shadowPlaneMat, 'opacity', lighting.shadowOpacity, rate);
  ease(contactShadowMat, 'opacity', lighting.contactShadow, rate);

  tint(sunLight.color, lighting.keyColor, rate);
  ease(sunLight, 'intensity', lighting.keyIntensity, rate);
  sunLight.position.lerp(scratchVector.set(...lighting.keyPos), rate);

  tint(hemiLight.color, lighting.hemiSky, rate);
  tint(hemiLight.groundColor, lighting.hemiGround, rate);
  ease(hemiLight, 'intensity', lighting.hemiIntensity, rate);

  tint(rimLight.color, lighting.rimColor, rate);
  ease(rimLight, 'intensity', lighting.rimIntensity, rate);
}

function blendSurfaces(plant, rate) {
  tint(leafUniforms.uLeafTint.value, plant.tint, rate);
  for (const [uniform, key] of LEAF_UNIFORM_KEYS) ease(leafUniforms[uniform], 'value', plant[key], rate);

  for (const material of [plantObj.matureLeafMat, plantObj.youngLeafMat]) {
    for (const key of LEAF_SURFACE_KEYS) ease(material, key, plant[key], rate);
    tint(material.sheenColor, plant.sheenColor, rate);
  }

  tint(stemMat.color, plant.stemColor, rate);
  ease(stemMat, 'roughness', plant.stemRoughness, rate);

  ease(potUniforms.uPotWet, 'value', plant.potWet, rate);
  ease(potUniforms.uPotDust, 'value', plant.potDust, rate);
  ease(potUniforms.uPotFrost, 'value', plant.frost, rate);

  const rimFrostTarget = plant.frost > RIM_FROST_THRESHOLD ? RIM_FROST_OPACITY : 0;
  ease(potObj.rimFrostMat, 'opacity', rimFrostTarget, rate);
  potObj.rimFrostMesh.visible = potObj.rimFrostMat.opacity > RIM_FROST_VISIBLE_OPACITY;
}

function blendMotion(plant, wind, rate) {
  ease(state, 'droop', plant.droop, rate);
  ease(state, 'curl', plant.curl, rate);
  ease(state, 'stalkDroop', plant.stalkDroop, rate);
  for (const [key, source, scale] of WIND_BLEND) ease(state, key, wind[source] * scale, rate);
}

/** Moves lighting, plant surfaces and wind towards a regime. A rate of 1 jumps straight to it. */
export function blendRegime(regime, rate) {
  blendLighting(regime.scene, rate);
  blendSurfaces(regime.plant, rate);
  blendMotion(regime.plant, regime.wind, rate);
}

function shapeMovedEnough() {
  return (
    Math.abs(state.droop - state.builtDroop) > GEOMETRY_CHANGE_THRESHOLD ||
    Math.abs(state.curl - state.builtCurl) > GEOMETRY_CHANGE_THRESHOLD ||
    Math.abs(state.stalkDroop - state.builtStalkDroop) > GEOMETRY_CHANGE_THRESHOLD
  );
}

function rebuildStemGeometry() {
  state.builtDroop = state.droop;
  state.builtCurl = state.curl;
  state.builtStalkDroop = state.stalkDroop;
  for (const stem of plantObj.stems) {
    updateStalkMesh(stem, state.stalkDroop);
    updateLeafGeometry(stem.leafGeo, state.droop, state.curl);
  }
}

/** Rebuilds leaf and stalk geometry only when droop, curl or wetness moved enough to be visible. */
export function refreshGeometry() {
  const moved = shapeMovedEnough();
  if (moved) rebuildStemGeometry();

  const wet = leafUniforms.uWet.value;
  if (!moved && Math.abs(wet - state.builtDropletWet) <= WET_CHANGE_THRESHOLD) return;
  state.builtDropletWet = wet;
  updateLeafDroplets(plantObj.stems, state.droop, state.curl, wet);
}
