/**
 * Procedural Botanical 3D Mesh & Geometry Builder
 * Generates an authentic, lush indoor houseplant (Ficus Elastica / Rubber Plant)
 * with a curved satin ceramic planter, dark rich potting soil,
 * organic arching petioles, and natural broad leaves with waxy specular highlights.
 */

import * as THREE from 'three';
import { createProceduralLeafTexture, createLeafNormalMap } from './plantTexture';
import type { PlantBioStatus } from '../../utils/plantPhysics';

export interface LeafNode {
  group: THREE.Group;
  stem: THREE.Mesh;
  leafMesh: THREE.Mesh;
  leafMaterial: THREE.MeshPhysicalMaterial;
  baseLeafAngle: number;
  phaseOffset: number;
  torsionPhase: number;
}

export interface LeafConfig {
  azimuthDeg: number;
  length: number;
  halfWidth: number;
  pitchDeg: number;
  phase: number;
  height: number;
  rollDeg: number;
}

export const LEAF_CONFIGS: LeafConfig[] = [
  // Spread out more + longer petiole reach for natural tropical look
  { azimuthDeg: 15,  length: 1.9,  halfWidth: 0.46, pitchDeg: 28, phase: 0.0, height: 2.05, rollDeg: -6  },
  { azimuthDeg: 80,  length: 2.0,  halfWidth: 0.48, pitchDeg: 32, phase: 1.1, height: 2.18, rollDeg: 7   },
  { azimuthDeg: 140, length: 1.75, halfWidth: 0.44, pitchDeg: 30, phase: 2.2, height: 2.28, rollDeg: -8  },
  { azimuthDeg: 200, length: 2.1,  halfWidth: 0.50, pitchDeg: 36, phase: 3.4, height: 2.12, rollDeg: 5   },
  { azimuthDeg: 260, length: 1.95, halfWidth: 0.47, pitchDeg: 34, phase: 4.5, height: 2.32, rollDeg: -6  },
  { azimuthDeg: 320, length: 1.80, halfWidth: 0.45, pitchDeg: 28, phase: 5.6, height: 2.48, rollDeg: 4   },
  { azimuthDeg: 50,  length: 1.40, halfWidth: 0.38, pitchDeg: 14, phase: 0.8, height: 2.80, rollDeg: 0   }, // Crowning apex
];

export function createPlanterPot(): THREE.Group {
  const potGroup = new THREE.Group();

  // 1. Satin warm bone ceramic material with soft specular highlight
  const ceramicMat = new THREE.MeshStandardMaterial({
    color: 0xf6f5f0,
    roughness: 0.32,
    metalness: 0.03,
  });

  // 2. Lathe geometry for smooth, elegant curved ceramic planter silhouette
  const potPoints: THREE.Vector2[] = [
    new THREE.Vector2(0.92, 0.0),   // Base center
    new THREE.Vector2(0.95, 0.1),   // Base chamfer
    new THREE.Vector2(1.10, 0.6),   // Lower curved belly
    new THREE.Vector2(1.26, 1.3),   // Mid flare
    new THREE.Vector2(1.32, 1.85),  // Upper waist
    new THREE.Vector2(1.36, 2.0),   // Rim lip outer
    new THREE.Vector2(1.22, 2.0),   // Rim lip top
    new THREE.Vector2(1.18, 1.88),  // Rim inner recess
  ];
  const potGeo = new THREE.LatheGeometry(potPoints, 48);
  potGeo.computeVertexNormals();
  const potMesh = new THREE.Mesh(potGeo, ceramicMat);
  potMesh.castShadow = true;
  potMesh.receiveShadow = true;
  potGroup.add(potMesh);

  // Soft beveled rim accent
  const rimGeo = new THREE.CylinderGeometry(1.36, 1.34, 0.12, 48);
  const rimMesh = new THREE.Mesh(rimGeo, ceramicMat);
  rimMesh.position.y = 1.96;
  rimMesh.castShadow = true;
  potGroup.add(rimMesh);

  // 3. Ceramic drainage saucer base
  const saucerPoints: THREE.Vector2[] = [
    new THREE.Vector2(0.96, 0.0),
    new THREE.Vector2(1.42, 0.02),
    new THREE.Vector2(1.44, 0.12),
    new THREE.Vector2(1.38, 0.16),
    new THREE.Vector2(1.05, 0.08),
  ];
  const saucerGeo = new THREE.LatheGeometry(saucerPoints, 48);
  const saucerMesh = new THREE.Mesh(saucerGeo, ceramicMat);
  saucerMesh.position.y = -0.02;
  saucerMesh.receiveShadow = true;
  potGroup.add(saucerMesh);

  // 4. Moist, rich organic potting soil
  const soilMat = new THREE.MeshStandardMaterial({
    color: 0x22170f,
    roughness: 0.98,
    metalness: 0.01,
  });
  const soilGeo = new THREE.CylinderGeometry(1.18, 1.14, 0.12, 36);
  const soilMesh = new THREE.Mesh(soilGeo, soilMat);
  soilMesh.position.y = 1.88;
  soilMesh.receiveShadow = true;
  potGroup.add(soilMesh);

  return potGroup;
}

export function buildCurvedLeafGeometry(
  length: number,
  maxHalfWidth: number,
  tipCurl: number
): THREE.BufferGeometry {
  const uSegments = 20; // wider for better vein normal map resolution
  const vSegments = 32; // more segments = smoother organic curve
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegments; iv++) {
    const v = iv / vSegments;
    // Narrow elliptical leaf — Ficus elastica is elongated (2:1 aspect), not round
    // Exponent < 0.5 makes width peak earlier, giving broader base + pointed tip
    const width = Math.sin(Math.pow(v, 0.55) * Math.PI) * maxHalfWidth;
    const y = v * length;

    // S-arch: leaf bows forward from stem attachment, then tip curls down
    const zLong =
      -Math.pow(v, 2.0) * 0.38
      - (v > 0.60 ? Math.pow((v - 0.60) / 0.40, 2.5) * (tipCurl * 0.8 + 0.10) : 0);

    for (let iu = 0; iu <= uSegments; iu++) {
      const uNorm = (iu / uSegments) * 2 - 1; // -1 to +1
      const x = uNorm * width;
      // V-keel along midrib + subtle natural margin ruffle
      const zKeel = -Math.pow(Math.abs(uNorm), 1.5) * (width * 0.28);
      const zRuffle = Math.sin(v * 16 + uNorm * 4) * (0.010 * Math.abs(uNorm));
      const z = zLong + zKeel + zRuffle;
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
): { mesh: THREE.Mesh; material: THREE.MeshPhysicalMaterial } {
  const geometry = buildCurvedLeafGeometry(length, maxHalfWidth, bio.tipCurlFactor);
  const texture = createProceduralLeafTexture(bio);
  const normalMap = createLeafNormalMap();

  // MeshPhysicalMaterial: transmission gives realistic SSS / leaf translucency
  // when backlit — the green light bleed through leaf is a key realism marker
  const material = new THREE.MeshPhysicalMaterial({
    map: texture,
    normalMap,
    normalScale: new THREE.Vector2(0.6, 0.6),
    color: 0xffffff,
    roughness: 0.38,
    metalness: 0.0,
    // Waxy cuticle sheen
    sheen: 0.5,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(0x88ffaa),
    // Subsurface scattering approximation via transmission
    transmission: 0.18,
    thickness: 0.12,
    attenuationColor: new THREE.Color(0x44cc66),
    attenuationDistance: 0.6,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, material };
}

export function createStemTube(points: THREE.Vector3[], radius = 0.046): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const stemGeo = new THREE.TubeGeometry(curve, 22, radius, 10, false);
  const stemMat = new THREE.MeshStandardMaterial({
    color: 0x1f4618,
    roughness: 0.58,
    metalness: 0.02,
  });
  const stem = new THREE.Mesh(stemGeo, stemMat);
  stem.castShadow = true;
  stem.receiveShadow = true;
  return stem;
}
