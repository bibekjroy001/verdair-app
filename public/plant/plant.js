import * as THREE from 'three';
import { createLeafCanvasTexture, createLeafNormalMap } from './leafTextures.js';
import { createAtmosphericLeafMaterial, createDynamicLeafGeometry, evaluateLeafPoint } from './leaf.js';
import { createTaperedStalkGeometry, stemMat, updateStalkMesh } from './stalk.js';


const STEM_CONFIGS = [
  { azimuth: 0.1,  reach: 0.72, height: 1.15, leafScale: 1.05, droop: 0.45 },
  { azimuth: 0.7,  reach: 0.85, height: 1.30, leafScale: 1.15, droop: 0.55 },
  { azimuth: 1.3,  reach: 0.65, height: 1.45, leafScale: 0.95, droop: 0.35 },
  { azimuth: 1.9,  reach: 0.90, height: 1.25, leafScale: 1.20, droop: 0.60 },
  { azimuth: 2.5,  reach: 0.70, height: 1.50, leafScale: 1.00, droop: 0.40 },
  { azimuth: 3.1,  reach: 0.82, height: 1.35, leafScale: 1.10, droop: 0.50 },
  { azimuth: 3.7,  reach: 0.95, height: 1.20, leafScale: 1.22, droop: 0.65 },
  { azimuth: 4.3,  reach: 0.60, height: 1.55, leafScale: 0.90, droop: 0.30 },
  { azimuth: 4.9,  reach: 0.88, height: 1.38, leafScale: 1.15, droop: 0.52 },
  { azimuth: 5.5,  reach: 0.75, height: 1.42, leafScale: 1.05, droop: 0.42 },
  { azimuth: 6.0,  reach: 0.55, height: 1.62, leafScale: 0.85, droop: 0.25, young: true },
];

// [u, v, scale] positions of water beads on each leaf surface
const DROPLET_UVS = [
  [0.24, 0.36, 0.95],
  [-0.28, 0.54, 1.15],
  [0.16, 0.72, 0.85],
  [-0.12, 0.86, 0.75],
];

const LEAF_LENGTH = 0.76;
const LEAF_WIDTH = 0.43;

function createDropletAssets() {
  const geo = new THREE.SphereGeometry(0.011, 10, 8);
  geo.scale(1.0, 1.25, 0.55);
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xe6f7ff,
    roughness: 0.04,
    metalness: 0.0,
    ior: 1.333,
    transparent: true,
    opacity: 0.8,
    clearcoat: 1.0,
  });
  return { geo, mat };
}

// Water beads are children of the leaf mesh so they stay locked onto moving leaves
function createLeafDroplets(leafMesh, dropletAssets) {
  return DROPLET_UVS.map(([u, v, baseScale]) => {
    const drop = new THREE.Mesh(dropletAssets.geo, dropletAssets.mat);
    drop.visible = false;
    drop.userData = { u, v, baseScale };
    leafMesh.add(drop);
    return drop;
  });
}

function createStemMotionState(cfg, idx) {
  const cosA = Math.cos(cfg.azimuth);
  const sinA = Math.sin(cfg.azimuth);
  return {
    cfg,
    idx,
    cosA,
    sinA,
    baseOffset: 0.08 + ((idx * 0.037) % 0.06),
    baseAnchorQuat: new THREE.Quaternion(),
    radialAxis: new THREE.Vector3(-sinA, 0, cosA),
    twistOffset: ((idx * 1.618) % 1 - 0.5) * 0.34,
    pitchBias: 0.16,
    phase: idx * 0.65,
    ampScale: 0.8 + ((idx * 0.31) % 0.45),
    rainImpulse: 0,
    stemSpringPos: 0,
    stemSpringVel: 0,
    leafSpringPos: 0,
    leafSpringVel: 0,
    twistSpringPos: 0,
    twistSpringVel: 0,
    queuedImpulses: [],
  };
}

function createCastingMesh(geometry, material) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildStem(cfg, idx, leafMat, dropletAssets) {
  const stemGroup = new THREE.Group();
  const stalkGeo = createTaperedStalkGeometry(28, 10);
  stemGroup.add(createCastingMesh(stalkGeo, stemMat));

  const leafAnchor = new THREE.Group();
  const leafGeo = createDynamicLeafGeometry(LEAF_LENGTH * cfg.leafScale, LEAF_WIDTH * cfg.leafScale);
  const leafMesh = createCastingMesh(leafGeo, leafMat);
  leafMesh.userData = { stemIdx: idx };
  leafAnchor.add(leafMesh);
  stemGroup.add(leafAnchor);

  const stemData = {
    ...createStemMotionState(cfg, idx),
    curve: new THREE.CatmullRomCurve3([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]),
    stalkGeo,
    leafGeo,
    leafAnchor,
    leafMesh,
    stemGroup,
    droplets: createLeafDroplets(leafMesh, dropletAssets),
  };
  updateStalkMesh(stemData, 0);
  stemGroup.userData = stemData;
  return stemData;
}

export function buildBotanicalPlant(soilY) {
  const root = new THREE.Group();
  const normalTex = createLeafNormalMap();
  const matureLeafMat = createAtmosphericLeafMaterial(createLeafCanvasTexture(false), normalTex, 'mature');
  const youngLeafMat = createAtmosphericLeafMaterial(createLeafCanvasTexture(true), normalTex, 'young');
  const dropletAssets = createDropletAssets();

  const stems = STEM_CONFIGS.map((cfg, idx) =>
    buildStem(cfg, idx, cfg.young ? youngLeafMat : matureLeafMat, dropletAssets));
  stems.forEach((stem) => root.add(stem.stemGroup));

  root.position.y = soilY;
  const leafMeshes = stems.map((stem) => stem.leafMesh);
  return { root, stems, leafMeshes, matureLeafMat, youngLeafMat, dropletMat: dropletAssets.mat };
}

const _dropPt = new THREE.Vector3();
const _dropU = new THREE.Vector3();
const _dropV = new THREE.Vector3();
const _dropTanU = new THREE.Vector3();
const _dropTanV = new THREE.Vector3();
const _dropNorm = new THREE.Vector3();
const _zAxis = new THREE.Vector3(0, 0, 1);

export function updateLeafDroplets(stems, droop, curl, wetAmount) {
  const show = wetAmount > 0.04;
  const sFactor = Math.min(1.0, wetAmount * 1.15);
  for (const st of stems) {
    const { length, width } = st.leafGeo.userData;
    for (const d of st.droplets) {
      d.visible = show;
      if (!show) continue;
      const { u, v, baseScale } = d.userData;
      evaluateLeafPoint(u, v, length, width, droop, curl, _dropPt);
      evaluateLeafPoint(u + 0.02, v, length, width, droop, curl, _dropU);
      evaluateLeafPoint(u, v + 0.02, length, width, droop, curl, _dropV);
      _dropTanU.subVectors(_dropU, _dropPt);
      _dropTanV.subVectors(_dropV, _dropPt);
      _dropNorm.crossVectors(_dropTanU, _dropTanV).normalize();
      if (_dropNorm.z < 0) _dropNorm.negate();

      const s = baseScale * sFactor;
      d.position.copy(_dropPt).addScaledVector(_dropNorm, 0.0042 * s);
      d.quaternion.setFromUnitVectors(_zAxis, _dropNorm);
      d.scale.set(s, s, s);
    }
  }
}
