// Leaf surface: the curved blade shape, the material with its weather shader, and the mesh updates.
import * as THREE from 'three';
import { LEAF_COMMON, LEAF_MAP, LEAF_ROUGHNESS } from './leafShader.js';

/** Shader numbers shared by every leaf. blend.js moves them towards the active weather scene. */
export const leafUniforms = {
  uLeafTint: { value: new THREE.Color(0xffffff) },
  uChlorosis: { value: 0.0 },
  uSoot: { value: 0.0 },
  uDust: { value: 0.0 },
  uFrost: { value: 0.0 },
  uHeatBleach: { value: 0.0 },
  uWet: { value: 0.0 },
};

const SEGMENTS_ACROSS = 16;
const SEGMENTS_ALONG = 28;
const TIP_HOOK_START = 0.62; // fraction of leaf length where the tip starts to hook downward
const TIP_HOOK_LENGTH = 0.38; // the hook grows over the last 38% of the leaf

// Shape numbers for evaluateLeafPoint. Fractions are of the leaf width or length.
const MIN_ALONG = 0.0001; // keeps the pointed tip and base from collapsing to exactly zero
const MIN_TAPER = 0.02; // the blade never narrows to a perfect point
const TAPER_CURVE = 0.65; // below 1 makes the blade widen quickly after the base
const CURL_SHRINK = 0.24; // how much the edges pull inwards when the leaf curls
const FOLD_DEPTH = 0.18; // the edges fold down by this fraction of the width
const EDGE_CURL = 0.15; // extra downward curl of the edges
const MIN_DROOP_SHARE = 0.06; // the leaf never lifts above this droop
const BASE_DROOP_SHARE = 0.16; // droop share of the leaf length with no droop setting
const DROOP_GAIN = 0.34; // droop share added per unit of the droop setting
const TIP_HOOK_DEPTH = 0.22; // the tip hooks down by this fraction of the length when fully curled
const REACH_LOSS = 0.16; // drooping shortens how far the leaf reaches upwards

function createLeafPhysicalMaterial(colorTexture, normalTexture) {
  return new THREE.MeshPhysicalMaterial({
    map: colorTexture,
    normalMap: normalTexture,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.36,
    metalness: 0.02,
    clearcoat: 0.15,
    clearcoatRoughness: 0.25,
    sheen: 0.35,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(0x9cf7b8),
    // Real transmission re-renders the whole scene every frame. A faint glow looks almost the same and costs far less.
    emissive: new THREE.Color(0x3cb357),
    emissiveIntensity: 0.04,
    side: THREE.DoubleSide,
  });
}

// `name` makes the cache key unique, so the mature and young leaf materials each compile their own shader.
export function createAtmosphericLeafMaterial(colorTexture, normalTexture, name) {
  const material = createLeafPhysicalMaterial(colorTexture, normalTexture);
  material.customProgramCacheKey = () => `botanical-leaf-${name}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, leafUniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', LEAF_COMMON)
      .replace('#include <map_fragment>', LEAF_MAP)
      .replace('#include <roughnessmap_fragment>', LEAF_ROUGHNESS);
  };
  return material;
}

/** Bundles what evaluateLeafPoint needs: the leaf's size and how much it droops and curls right now. */
export function getLeafShape(geometry, droop, curl) {
  const { length, width } = geometry.userData;
  return { length, width, droop, curl };
}

/**
 * Writes the 3D position of the leaf surface at a point into `out`.
 * `across` runs -1..1 over the blade width, `along` runs 0..1 from stalk to tip.
 * `shape` comes from getLeafShape.
 */
export function evaluateLeafPoint(across, along, shape, out) {
  const { length, width, droop, curl } = shape;
  const alongClamped = Math.min(Math.max(along, MIN_ALONG), 1.0);
  const acrossClamped = Math.min(Math.max(across, -1.0), 1.0);
  const edgeness = Math.abs(acrossClamped); // 0 on the midrib, 1 at the edge
  const taper = Math.max(Math.sin(Math.pow(alongClamped, TAPER_CURVE) * Math.PI), MIN_TAPER);

  const inwardShrink = 1.0 - curl * CURL_SHRINK * Math.pow(edgeness, 2.0) * Math.sin(alongClamped * Math.PI);
  const x = acrossClamped * (width * 0.5) * taper * inwardShrink;

  const fold = -Math.pow(edgeness, 1.5) * (width * FOLD_DEPTH) * taper;
  const edgeCurl = curl * width * EDGE_CURL * Math.pow(edgeness, 2.2) * Math.sin(alongClamped * Math.PI);

  const droopShare = Math.max(MIN_DROOP_SHARE, BASE_DROOP_SHARE + droop * DROOP_GAIN);
  const longDroop = -Math.pow(alongClamped, 1.8) * (length * droopShare);
  const hookProgress = (alongClamped - TIP_HOOK_START) / TIP_HOOK_LENGTH;
  const tipHook = alongClamped > TIP_HOOK_START ? -Math.pow(hookProgress, 2.1) * (length * TIP_HOOK_DEPTH * curl) : 0;

  const z = fold + edgeCurl + longDroop + tipHook;
  const y = alongClamped * length - Math.abs(longDroop + tipHook) * REACH_LOSS;
  out.set(x, y, z);
}

// Every vertex remembers its (across, along) position, so the shape can be rebuilt whenever droop or curl change.
export function createDynamicLeafGeometry(length, width) {
  const geometry = new THREE.PlaneGeometry(width, length, SEGMENTS_ACROSS, SEGMENTS_ALONG);
  const count = geometry.attributes.position.count;
  const uvs = geometry.attributes.uv.array;
  const surfaceCoords = new Float32Array(count * 2);

  for (let i = 0; i < count; i++) {
    surfaceCoords[i * 2] = uvs[i * 2] * 2 - 1; // plane u 0..1 becomes -1..1 across the blade
    surfaceCoords[i * 2 + 1] = uvs[i * 2 + 1];
  }

  geometry.userData = { length, width, surfaceCoords };
  updateLeafGeometry(geometry, 0.0, 0.0);
  return geometry;
}

const leafPoint = new THREE.Vector3();
export function updateLeafGeometry(geometry, droop, curl) {
  const { surfaceCoords } = geometry.userData;
  const shape = getLeafShape(geometry, droop, curl);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    evaluateLeafPoint(surfaceCoords[i * 2], surfaceCoords[i * 2 + 1], shape, leafPoint);
    positions.setXYZ(i, leafPoint.x, leafPoint.y, leafPoint.z);
  }
  positions.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
}
