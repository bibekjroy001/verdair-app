// Water beads on wet leaves: built once per leaf, then placed on the leaf surface as it moves.
import * as THREE from 'three';
import { evaluateLeafPoint, getLeafShape } from './leaf.js';

// [across, along, scale] positions of water beads on each leaf surface (see evaluateLeafPoint)
const DROPLET_POSITIONS = [
  [0.24, 0.36, 0.95],
  [-0.28, 0.54, 1.15],
  [0.16, 0.72, 0.85],
  [-0.12, 0.86, 0.75],
];

const DROPLET_RADIUS = 0.011;
const DROPLETS_VISIBLE_WETNESS = 0.04;
const DROPLET_SIZE_PER_WETNESS = 1.15;
const DROPLET_LIFT = 0.0042; // keeps a bead just above the leaf surface
const DROPLET_NORMAL_STEP = 0.02; // surface step used to estimate which way the leaf faces

export function createDropletAssets() {
  const geometry = new THREE.SphereGeometry(DROPLET_RADIUS, 10, 8);
  geometry.scale(1.0, 1.25, 0.55); // flattened, so it sits on the leaf like a bead
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xe6f7ff,
    roughness: 0.04,
    metalness: 0.0,
    ior: 1.333,
    transparent: true,
    opacity: 0.8,
    clearcoat: 1.0,
  });
  return { geometry, material };
}

// Water beads are children of the leaf mesh so they stay locked onto moving leaves
export function createLeafDroplets(leafMesh, dropletAssets) {
  return DROPLET_POSITIONS.map(([across, along, baseScale]) => {
    const drop = new THREE.Mesh(dropletAssets.geometry, dropletAssets.material);
    drop.visible = false;
    drop.userData = { across, along, baseScale };
    leafMesh.add(drop);
    return drop;
  });
}

const dropPoint = new THREE.Vector3();
const dropPointAcross = new THREE.Vector3();
const dropPointAlong = new THREE.Vector3();
const dropTangentAcross = new THREE.Vector3();
const dropTangentAlong = new THREE.Vector3();
const dropNormal = new THREE.Vector3();
const FORWARD_AXIS = new THREE.Vector3(0, 0, 1);

// Finds which way the leaf faces at the droplet's spot by taking two small steps along the surface.
function placeDroplet(drop, leafShape, sizeFactor) {
  const { across, along, baseScale } = drop.userData;
  evaluateLeafPoint(across, along, leafShape, dropPoint);
  evaluateLeafPoint(across + DROPLET_NORMAL_STEP, along, leafShape, dropPointAcross);
  evaluateLeafPoint(across, along + DROPLET_NORMAL_STEP, leafShape, dropPointAlong);
  dropTangentAcross.subVectors(dropPointAcross, dropPoint);
  dropTangentAlong.subVectors(dropPointAlong, dropPoint);
  dropNormal.crossVectors(dropTangentAcross, dropTangentAlong).normalize();
  if (dropNormal.z < 0) dropNormal.negate();

  const size = baseScale * sizeFactor;
  drop.position.copy(dropPoint).addScaledVector(dropNormal, DROPLET_LIFT * size);
  drop.quaternion.setFromUnitVectors(FORWARD_AXIS, dropNormal);
  drop.scale.set(size, size, size);
}

export function updateLeafDroplets(stems, droop, curl, wetAmount) {
  const show = wetAmount > DROPLETS_VISIBLE_WETNESS;
  const sizeFactor = Math.min(1.0, wetAmount * DROPLET_SIZE_PER_WETNESS);
  for (const stem of stems) {
    const leafShape = getLeafShape(stem.leafGeo, droop, curl);
    for (const drop of stem.droplets) {
      drop.visible = show;
      if (show) placeDroplet(drop, leafShape, sizeFactor);
    }
  }
}
