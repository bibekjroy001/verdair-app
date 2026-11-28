import * as THREE from 'three';
import { hemiLight, renderer, rimLight, scene, shadowPlaneMat, sunLight } from './stage.js';
import { contactShadowMat } from './pot.js';
import { leafUniforms, updateLeafGeometry } from './leaf.js';
import { stemMat, updateStalkMesh } from './stalk.js';
import { potUniforms } from './potShader.js';
import { updateLeafDroplets } from './plant.js';
import { plantObj, potObj } from './world.js';
import { MOTION, state } from './state.js';

const _color = new THREE.Color();
const _vec = new THREE.Vector3();

const ease = (obj, key, to, rate) => {
  obj[key] += (to - obj[key]) * rate;
};
const tint = (color, hex, rate) => {
  color.lerp(_color.set(hex), rate);
};

const LEAF_UNIFORMS = [['uChlorosis', 'chlorosis'], ['uSoot', 'soot'], ['uDust', 'dust'], ['uFrost', 'frost'], ['uHeatBleach', 'heatBleach'], ['uWet', 'wet']];
const LEAF_SURFACE = ['roughness', 'clearcoat', 'clearcoatRoughness', 'sheen'];
const WIND = [['windAmp', 'amp', MOTION], ['windPeriod', 'period', 1], ['gustBias', 'gustBias', MOTION], ['flutterFreq', 'flutterFreq', 1], ['flutterAmp', 'flutterAmp', MOTION], ['torsionAmp', 'torsionAmp', MOTION], ['rainPatter', 'rainPatter', MOTION]];

function blendLighting(sc, rate) {
  tint(scene.background, sc.bg, rate);
  tint(scene.fog.color, sc.fog, rate);
  ease(scene.fog, 'density', sc.fogDensity, rate);
  ease(renderer, 'toneMappingExposure', sc.exposure, rate);
  ease(shadowPlaneMat, 'opacity', sc.shadowOpacity, rate);
  ease(contactShadowMat, 'opacity', sc.contactShadow, rate);

  tint(sunLight.color, sc.keyColor, rate);
  ease(sunLight, 'intensity', sc.keyIntensity, rate);
  sunLight.position.lerp(_vec.set(...sc.keyPos), rate);

  tint(hemiLight.color, sc.hemiSky, rate);
  tint(hemiLight.groundColor, sc.hemiGround, rate);
  ease(hemiLight, 'intensity', sc.hemiIntensity, rate);

  tint(rimLight.color, sc.rimColor, rate);
  ease(rimLight, 'intensity', sc.rimIntensity, rate);
}

function blendSurfaces(pl, rate) {
  tint(leafUniforms.uLeafTint.value, pl.tint, rate);
  for (const [uniform, key] of LEAF_UNIFORMS) ease(leafUniforms[uniform], 'value', pl[key], rate);

  for (const mat of [plantObj.matureLeafMat, plantObj.youngLeafMat]) {
    for (const key of LEAF_SURFACE) ease(mat, key, pl[key], rate);
    tint(mat.sheenColor, pl.sheenColor, rate);
  }

  tint(stemMat.color, pl.stemColor, rate);
  ease(stemMat, 'roughness', pl.stemRoughness, rate);

  ease(potUniforms.uPotWet, 'value', pl.potWet, rate);
  ease(potUniforms.uPotDust, 'value', pl.potDust, rate);
  ease(potUniforms.uPotFrost, 'value', pl.frost, rate);

  ease(potObj.rimFrostMat, 'opacity', pl.frost > 0.2 ? 0.9 : 0, rate);
  potObj.rimFrostMesh.visible = potObj.rimFrostMat.opacity > 0.015;
}

function blendMotion(pl, wd, rate) {
  ease(state, 'droop', pl.droop, rate);
  ease(state, 'curl', pl.curl, rate);
  ease(state, 'stalkDroop', pl.stalkDroop, rate);
  for (const [key, source, scale] of WIND) ease(state, key, wd[source] * scale, rate);
}

/** Moves lighting, plant surfaces and wind towards a regime. A rate of 1 jumps straight to it. */
export function blendRegime(regime, rate) {
  blendLighting(regime.scene, rate);
  blendSurfaces(regime.plant, rate);
  blendMotion(regime.plant, regime.wind, rate);
}

const GEOMETRY_EPSILON = 0.0006;
const WET_EPSILON = 0.002;

/** Rebuilds leaf and stalk geometry only when droop, curl or wetness moved enough to be visible. */
export function refreshGeometry() {
  const moved =
    Math.abs(state.droop - state.lastGeomDroop) > GEOMETRY_EPSILON ||
    Math.abs(state.curl - state.lastGeomCurl) > GEOMETRY_EPSILON ||
    Math.abs(state.stalkDroop - state.lastGeomStalk) > GEOMETRY_EPSILON;

  if (moved) {
    state.lastGeomDroop = state.droop;
    state.lastGeomCurl = state.curl;
    state.lastGeomStalk = state.stalkDroop;
    for (const st of plantObj.stems) {
      updateStalkMesh(st, state.stalkDroop);
      updateLeafGeometry(st.leafGeo, state.droop, state.curl);
    }
  }

  const wet = leafUniforms.uWet.value;
  if (moved || Math.abs(wet - state.lastDropletWet) > WET_EPSILON) {
    state.lastDropletWet = wet;
    updateLeafDroplets(plantObj.stems, state.droop, state.curl, wet);
  }
}
