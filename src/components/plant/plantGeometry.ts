/**
 * Procedural Botanical 3D Mesh & Geometry Builder
 * Generates minimalist ceramic planters, rich potting soil,
 * curved organic petiole stems, and realistic broad leaves (Ficus Elastica / Peace Lily).
 */

import * as THREE from 'three';
import { createProceduralLeafTexture } from './plantTexture';
import type { PlantBioStatus } from '../../utils/plantPhysics';

export interface LeafNode {
  group: THREE.Group;
  stem: THREE.Mesh;
  leafMesh: THREE.Mesh;
  leafMaterial: THREE.MeshStandardMaterial;
  baseLeafAngle: number;
  phaseOffset: number;
}

export interface LeafConfig {
  azimuthDeg: number;
  length: number;
  halfWidth: number;
  pitchDeg: number;
  phase: number;
  height: number;
}

export const LEAF_CONFIGS: LeafConfig[] = [
  { azimuthDeg: 15, length: 1.5, halfWidth: 0.48, pitchDeg: 32, phase: 0.0, height: 2.1 },
  { azimuthDeg: 85, length: 1.6, halfWidth: 0.50, pitchDeg: 38, phase: 1.2, height: 2.2 },
  { azimuthDeg: 155, length: 1.45, halfWidth: 0.46, pitchDeg: 35, phase: 2.3, height: 2.3 },
  { azimuthDeg: 225, length: 1.65, halfWidth: 0.52, pitchDeg: 40, phase: 3.5, height: 2.2 },
  { azimuthDeg: 295, length: 1.55, halfWidth: 0.49, pitchDeg: 34, phase: 4.8, height: 2.4 },
  { azimuthDeg: 40, length: 1.2, halfWidth: 0.38, pitchDeg: 18, phase: 5.6, height: 2.7 },
];

export function createPlanterPot(): THREE.Group {
  const potGroup = new THREE.Group();

  // Ceramic planter material with specular sheen
  const ceramicMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.28,
    metalness: 0.05,
  });

  // Tapered cylindrical ceramic pot body
  const bodyGeo = new THREE.CylinderGeometry(1.2, 0.95, 2.0, 36, 1, false);
  const bodyMesh = new THREE.Mesh(bodyGeo, ceramicMat);
  bodyMesh.position.y = 1.0;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  potGroup.add(bodyMesh);

  // Soft beveled rim
  const rimGeo = new THREE.CylinderGeometry(1.24, 1.22, 0.16, 36);
  const rimMesh = new THREE.Mesh(rimGeo, ceramicMat);
  rimMesh.position.y = 2.0;
  rimMesh.castShadow = true;
  potGroup.add(rimMesh);

  // Minimalist drainage tray / pedestal
  const trayGeo = new THREE.CylinderGeometry(1.28, 1.24, 0.14, 36);
  const trayMesh = new THREE.Mesh(trayGeo, ceramicMat);
  trayMesh.position.y = 0.07;
  trayMesh.receiveShadow = true;
  potGroup.add(trayMesh);

  // Rich potting soil bed
  const soilMat = new THREE.MeshStandardMaterial({
    color: 0x2b1d14,
    roughness: 0.96,
    metalness: 0.02,
  });
  const soilGeo = new THREE.CylinderGeometry(1.16, 1.16, 0.08, 36);
  const soilMesh = new THREE.Mesh(soilGeo, soilMat);
  soilMesh.position.y = 1.95;
  soilMesh.receiveShadow = true;
  potGroup.add(soilMesh);

  return potGroup;
}

export function buildCurvedLeafGeometry(
  length: number,
  maxHalfWidth: number,
  tipCurl: number
): THREE.BufferGeometry {
  const uSegments = 12;
  const vSegments = 18;
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegments; iv++) {
    const v = iv / vSegments;
    const width = Math.sin(Math.pow(v, 0.65) * Math.PI) * maxHalfWidth;
    const y = v * length;
    // Arching longitudinal camber + apex curl
    const zLong = -Math.pow(v, 2.0) * 0.45 - (v > 0.7 ? Math.pow((v - 0.7) / 0.3, 2.0) * (tipCurl * 0.8) : 0);

    for (let iu = 0; iu <= uSegments; iu++) {
      const uNorm = (iu / uSegments) * 2 - 1; // -1 to 1
      const x = uNorm * width;
      // Transverse V-arch / convex gutter along midrib
      const zTrans = -Math.pow(Math.abs(uNorm), 1.6) * (width * 0.28);
      const z = zLong + zTrans;

      vertices.push(x, y, z);
      uvs.push((uNorm + 1) * 0.5, 1 - v);
    }
  }

  for (let iv = 0; iv < vSegments; iv++) {
    for (let iu = 0; iu < uSegments; iu++) {
      const a = iv * (uSegments + 1) + iu;
      const b = (iv + 1) * (uSegments + 1) + iu;
      const c = (iv + 1) * (uSegments + 1) + iu + 1;
      const d = iv * (uSegments + 1) + iu + 1;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createFicusLeaf(
  length: number,
  maxHalfWidth: number,
  bio: PlantBioStatus
): { mesh: THREE.Mesh; material: THREE.MeshStandardMaterial } {
  const geometry = buildCurvedLeafGeometry(length, maxHalfWidth, bio.tipCurlFactor);
  const texture = createProceduralLeafTexture(bio);

  const material = new THREE.MeshStandardMaterial({
    map: texture,
    color: 0xffffff,
    roughness: 0.32,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, material };
}

export function createStemTube(points: THREE.Vector3[], radius = 0.055): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const stemGeo = new THREE.TubeGeometry(curve, 18, radius, 8, false);
  const stemMat = new THREE.MeshStandardMaterial({
    color: 0x224a1b,
    roughness: 0.65,
    metalness: 0.02,
  });
  const stem = new THREE.Mesh(stemGeo, stemMat);
  stem.castShadow = true;
  return stem;
}
