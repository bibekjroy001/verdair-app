// Builds the eleven stems: each one a stalk, a leaf and the water beads that sit on it.
import * as THREE from 'three';
import { createLeafCanvasTexture, createLeafNormalMap } from './leafTextures.js';
import { createAtmosphericLeafMaterial, createDynamicLeafGeometry } from './leaf.js';
import { createDropletAssets, createLeafDroplets } from './droplets.js';
import { createTaperedStalkGeometry, stemMat, updateStalkMesh } from './stalk.js';

/**
 * One row per stem, in world units unless noted:
 *  azimuth   - angle around the pot's vertical axis, radians
 *  reach     - horizontal distance from the pot centre to the leaf tip
 *  height    - stalk height above the soil
 *  leafScale - multiplier on LEAF_LENGTH and LEAF_WIDTH
 *  droop     - how far the leaf tip sags below the stalk height
 *  young     - optional, uses the lighter new-growth leaf material
 */
const STEM_CONFIGS = [
  { azimuth: 0.1, reach: 0.72, height: 1.15, leafScale: 1.05, droop: 0.45 },
  { azimuth: 0.7, reach: 0.85, height: 1.3, leafScale: 1.15, droop: 0.55 },
  { azimuth: 1.3, reach: 0.65, height: 1.45, leafScale: 0.95, droop: 0.35 },
  { azimuth: 1.9, reach: 0.9, height: 1.25, leafScale: 1.2, droop: 0.6 },
  { azimuth: 2.5, reach: 0.7, height: 1.5, leafScale: 1.0, droop: 0.4 },
  { azimuth: 3.1, reach: 0.82, height: 1.35, leafScale: 1.1, droop: 0.5 },
  { azimuth: 3.7, reach: 0.95, height: 1.2, leafScale: 1.22, droop: 0.65 },
  { azimuth: 4.3, reach: 0.6, height: 1.55, leafScale: 0.9, droop: 0.3 },
  { azimuth: 4.9, reach: 0.88, height: 1.38, leafScale: 1.15, droop: 0.52 },
  { azimuth: 5.5, reach: 0.75, height: 1.42, leafScale: 1.05, droop: 0.42 },
  { azimuth: 6.0, reach: 0.55, height: 1.62, leafScale: 0.85, droop: 0.25, young: true },
];

const LEAF_LENGTH = 0.76;
const LEAF_WIDTH = 0.43;

// Each stem gets slightly different timing and size from its index, so the stems never move in unison.
const GOLDEN_RATIO = 1.618; // fractional parts of index * GOLDEN_RATIO spread evenly, so no two stems twist alike
const BASE_OFFSET = { min: 0.08, step: 0.037, spread: 0.06 }; // distance of the stalk base from the pot centre
const TWIST_SPREAD = 0.34; // radians; total range of the leaf twist
const PITCH_BIAS = 0.16; // radians the leaf is tilted forward at rest
const PHASE_STEP = 0.65; // seconds of sway delay between neighbouring stems
const SWAY_STRENGTH = { min: 0.8, step: 0.31, spread: 0.45 }; // multiplier on the wind sway of a stem

/**
 * Everything the wind and spring code needs to move one stem. The springs carry taps and raindrops:
 * position is how far the part is pushed, velocity is how fast it moves back.
 */
function createStemMotionState(config, index) {
  const cosAzimuth = Math.cos(config.azimuth);
  const sinAzimuth = Math.sin(config.azimuth);
  return {
    config,
    index,
    cosAzimuth,
    sinAzimuth,
    baseOffset: BASE_OFFSET.min + ((index * BASE_OFFSET.step) % BASE_OFFSET.spread),
    baseAnchorQuaternion: new THREE.Quaternion(),
    radialAxis: new THREE.Vector3(-sinAzimuth, 0, cosAzimuth),
    twistOffset: (((index * GOLDEN_RATIO) % 1) - 0.5) * TWIST_SPREAD,
    pitchBias: PITCH_BIAS,
    phase: index * PHASE_STEP,
    ampScale: SWAY_STRENGTH.min + ((index * SWAY_STRENGTH.step) % SWAY_STRENGTH.spread),
    rainImpulse: 0,
    stemSpringPosition: 0,
    stemSpringVelocity: 0,
    leafSpringPosition: 0,
    leafSpringVelocity: 0,
    twistSpringPosition: 0,
    twistSpringVelocity: 0,
    queuedImpulses: [],
  };
}

function createCastingMesh(geometry, material) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createLeaf(config, index, leafMaterial) {
  const leafGeo = createDynamicLeafGeometry(LEAF_LENGTH * config.leafScale, LEAF_WIDTH * config.leafScale);
  const leafMesh = createCastingMesh(leafGeo, leafMaterial);
  leafMesh.userData = { stemIndex: index };
  const leafAnchor = new THREE.Group();
  leafAnchor.add(leafMesh);
  return { leafGeo, leafMesh, leafAnchor };
}

// The stalk bends along four control points; updateStalkMesh moves them every time the droop changes.
function createStalkCurve() {
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
  ]);
}

function buildStem(config, index, leafMaterial, dropletAssets) {
  const stemGroup = new THREE.Group();
  const stalkGeo = createTaperedStalkGeometry();
  stemGroup.add(createCastingMesh(stalkGeo, stemMat));

  const leaf = createLeaf(config, index, leafMaterial);
  stemGroup.add(leaf.leafAnchor);

  const stemData = {
    ...createStemMotionState(config, index),
    ...leaf,
    curve: createStalkCurve(),
    stalkGeo,
    stemGroup,
    droplets: createLeafDroplets(leaf.leafMesh, dropletAssets),
  };
  updateStalkMesh(stemData, 0);
  stemGroup.userData = stemData;
  return stemData;
}

export function buildBotanicalPlant(soilY) {
  const root = new THREE.Group();
  const normalTexture = createLeafNormalMap();
  const matureLeafMat = createAtmosphericLeafMaterial(createLeafCanvasTexture(false), normalTexture, 'mature');
  const youngLeafMat = createAtmosphericLeafMaterial(createLeafCanvasTexture(true), normalTexture, 'young');
  const dropletAssets = createDropletAssets();

  const stems = STEM_CONFIGS.map((config, index) =>
    buildStem(config, index, config.young ? youngLeafMat : matureLeafMat, dropletAssets),
  );
  stems.forEach((stem) => root.add(stem.stemGroup));

  root.position.y = soilY;
  const leafMeshes = stems.map((stem) => stem.leafMesh);
  return { root, stems, leafMeshes, matureLeafMat, youngLeafMat };
}
