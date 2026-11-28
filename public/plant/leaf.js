import * as THREE from 'three';
import { LEAF_COMMON, LEAF_MAP, LEAF_ROUGHNESS } from './leafShader.js';

export const leafUniforms = {
  uLeafTint: { value: new THREE.Color(0xffffff) },
  uChlorosis: { value: 0.0 },
  uSoot: { value: 0.0 },
  uDust: { value: 0.0 },
  uFrost: { value: 0.0 },
  uHeatBleach: { value: 0.0 },
  uWet: { value: 0.0 },
};


function createLeafPhysicalMaterial(mapTex, normalTex) {
  return new THREE.MeshPhysicalMaterial({
    map: mapTex,
    normalMap: normalTex,
    normalScale: new THREE.Vector2(0.80, 0.80),
    roughness: 0.36,
    metalness: 0.02,
    clearcoat: 0.15,
    clearcoatRoughness: 0.25,
    sheen: 0.35,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(0x9cf7b8),
    // Real transmission re-renders the whole scene every frame; a faint glow gives the same soft look at a fraction of the cost.
    emissive: new THREE.Color(0x3cb357),
    emissiveIntensity: 0.04,
    side: THREE.DoubleSide,
  });
}

export function createAtmosphericLeafMaterial(mapTex, normalTex, key) {
  const mat = createLeafPhysicalMaterial(mapTex, normalTex);
  mat.customProgramCacheKey = () => `botanical-leaf-${key}`;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, leafUniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', LEAF_COMMON)
      .replace('#include <map_fragment>', LEAF_MAP)
      .replace('#include <roughnessmap_fragment>', LEAF_ROUGHNESS);
  };
  return mat;
}
export function evaluateLeafPoint(u, v, length, width, droopFactor, curlFactor, out) {
  const vc = Math.min(Math.max(v, 0.0001), 1.0);
  const uc = Math.min(Math.max(u, -1.0), 1.0);
  const absU = Math.abs(uc);
  const taper = Math.max(Math.sin(Math.pow(vc, 0.65) * Math.PI), 0.02);

  const inwardShrink = 1.0 - curlFactor * 0.24 * Math.pow(absU, 2.0) * Math.sin(vc * Math.PI);
  const x = uc * (width * 0.5) * taper * inwardShrink;

  const fold = -Math.pow(absU, 1.5) * (width * 0.18) * taper;
  const edgeCurl = curlFactor * width * 0.15 * Math.pow(absU, 2.2) * Math.sin(vc * Math.PI);

  const droopMult = Math.max(0.06, 0.16 + droopFactor * 0.34);
  const longDroop = -Math.pow(vc, 1.8) * (length * droopMult);
  const tipHook = vc > 0.62 ? -Math.pow((vc - 0.62) / 0.38, 2.1) * (length * 0.22 * curlFactor) : 0;

  const z = fold + edgeCurl + longDroop + tipHook;
  const y = vc * length - Math.abs(longDroop + tipHook) * 0.16;
  out.set(x, y, z);
}

export function createDynamicLeafGeometry(length, width) {
  const segX = 16;
  const segY = 28;
  const geo = new THREE.PlaneGeometry(width, length, segX, segY);
  const count = geo.attributes.position.count;
  const uvArr = geo.attributes.uv.array;
  const meta = new Float32Array(count * 2);

  for (let i = 0; i < count; i++) {
    meta[i * 2] = uvArr[i * 2] * 2 - 1;
    meta[i * 2 + 1] = uvArr[i * 2 + 1];
  }

  geo.userData = { length, width, meta };
  updateLeafGeometry(geo, 0.0, 0.0);
  return geo;
}

const _leafPt = new THREE.Vector3();
export function updateLeafGeometry(geo, droopFactor, curlFactor) {
  const { length, width, meta } = geo.userData;
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    evaluateLeafPoint(meta[i * 2], meta[i * 2 + 1], length, width, droopFactor, curlFactor, _leafPt);
    pos.setXYZ(i, _leafPt.x, _leafPt.y, _leafPt.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
}
