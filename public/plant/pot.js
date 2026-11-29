// Builds the terracotta pot, its soil, the frost on its rim and the soft shadow on the floor.
import * as THREE from 'three';
import { createContactShadowTexture, createFrostRimeTexture } from './textures.js';
import { scene } from './stage.js';
import { applyPotSoilShader } from './potShader.js';

const TEXTURE_SIZE = 512; // px
const POT_HEIGHT = 0.85;
const SOIL_RADIUS = 0.44;
const SOIL_SURFACE_DROP = 0.055; // soil sits this far below the pot rim
const PLANT_ROOT_DROP = 0.038; // stems start this far below the rim so they emerge from the soil mound
const SOIL_MOUND_HEIGHT = 0.028;
const SOIL_RIPPLE_HEIGHT = 0.004;
const LATHE_SEGMENTS = 72;
const CONTACT_SHADOW_SIZE = 1.75;
const CONTACT_SHADOW_OPACITY = 0.24;
const FLOOR_LIFT = 0.002; // just above the floor to avoid z-fighting
const TERRACOTTA_SPECKS = 3600;
const SOIL_GRAINS = 4200;

// Pots and rims are made by spinning a side outline around the vertical axis. Each point is [radius, height].
const POT_PROFILE = [
  [0.34, 0.0],
  [0.35, 0.03],
  [0.4, 0.3],
  [0.45, 0.65],
  [0.47, POT_HEIGHT - 0.04],
  [0.49, POT_HEIGHT - 0.01],
  [0.485, POT_HEIGHT],
  [0.44, POT_HEIGHT],
  [0.43, POT_HEIGHT - 0.12],
];
const RIM_FROST_PROFILE = [
  [0.47, POT_HEIGHT - 0.042],
  [0.492, POT_HEIGHT - 0.01],
  [0.486, POT_HEIGHT + 0.003],
  [0.438, POT_HEIGHT + 0.003],
  [0.432, POT_HEIGHT - 0.036],
];

export const contactShadowMat = new THREE.MeshBasicMaterial({
  map: createContactShadowTexture(),
  transparent: true,
  opacity: CONTACT_SHADOW_OPACITY,
  depthWrite: false,
});

const contactShadowMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(CONTACT_SHADOW_SIZE, CONTACT_SHADOW_SIZE),
  contactShadowMat,
);
contactShadowMesh.rotation.x = -Math.PI / 2;
contactShadowMesh.position.y = FLOOR_LIFT;
scene.add(contactShadowMesh);

function createSrgbCanvasTexture(draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = TEXTURE_SIZE;
  draw(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// A warm clay gradient with faint horizontal throw lines and light and dark specks.
function drawTerracotta(context) {
  const gradient = context.createLinearGradient(0, 0, 0, TEXTURE_SIZE);
  gradient.addColorStop(0, '#c9714f');
  gradient.addColorStop(0.5, '#ba613f');
  gradient.addColorStop(1, '#984426');
  context.fillStyle = gradient;
  context.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);

  for (let y = 0; y < TEXTURE_SIZE; y += 3) {
    context.fillStyle = `rgba(255, 255, 255, ${Math.random() * 0.018})`;
    context.fillRect(0, y, TEXTURE_SIZE, 1);
  }
  for (let i = 0; i < TERRACOTTA_SPECKS; i++) {
    context.fillStyle =
      Math.random() > 0.5
        ? `rgba(255, 232, 210, ${Math.random() * 0.045})`
        : `rgba(45, 18, 8, ${Math.random() * 0.045})`;
    context.fillRect(Math.random() * TEXTURE_SIZE, Math.random() * TEXTURE_SIZE, 1.5, 1.5);
  }
}

// Most grains are dark. A few are pale, like small stones.
function pickSoilGrainColor(roll) {
  if (roll > 0.94) return '#6e6459';
  if (roll > 0.6) return '#352214';
  if (roll > 0.3) return '#140c06';
  return '#2a1c11';
}

function drawSoil(context) {
  context.fillStyle = '#21160e';
  context.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  for (let i = 0; i < SOIL_GRAINS; i++) {
    context.fillStyle = pickSoilGrainColor(Math.random());
    context.beginPath();
    context.arc(Math.random() * TEXTURE_SIZE, Math.random() * TEXTURE_SIZE, Math.random() * 2.8 + 0.6, 0, Math.PI * 2);
    context.fill();
  }
}

function createLatheMesh(points, material) {
  const profile = points.map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.Mesh(new THREE.LatheGeometry(profile, LATHE_SEGMENTS), material);
}

function createPotBody() {
  const potMaterial = new THREE.MeshStandardMaterial({
    map: createSrgbCanvasTexture(drawTerracotta),
    roughness: 0.74,
    metalness: 0.02,
  });
  applyPotSoilShader(potMaterial, false, 'botanical-pot-mat');
  const mesh = createLatheMesh(POT_PROFILE, potMaterial);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// A thin icy layer that hugs the rim. It stays invisible until the frost scene fades it in.
function createRimFrost() {
  const rimFrostMat = new THREE.MeshStandardMaterial({
    map: createFrostRimeTexture(),
    color: 0xf4fbff,
    transparent: true,
    opacity: 0,
    roughness: 0.28,
    metalness: 0.06,
    depthWrite: false,
  });
  const rimFrostMesh = createLatheMesh(RIM_FROST_PROFILE, rimFrostMat);
  rimFrostMesh.visible = false;
  return { rimFrostMat, rimFrostMesh };
}

// A flat ring lifted into a low mound with small ripples, so the soil does not look like a flat disc.
function createMoundedSoilGeometry() {
  const geometry = new THREE.RingGeometry(0.001, SOIL_RADIUS, 56, 8);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const radial = Math.hypot(x, y) / SOIL_RADIUS;
    positions.setZ(
      i,
      SOIL_MOUND_HEIGHT * (1 - radial * radial) + Math.sin(x * 19 + y * 17) * SOIL_RIPPLE_HEIGHT * (1 - radial * 0.6),
    );
  }
  geometry.computeVertexNormals();
  return geometry;
}

function createSoilBed() {
  const soilMaterial = new THREE.MeshStandardMaterial({
    map: createSrgbCanvasTexture(drawSoil),
    roughness: 0.94,
    metalness: 0.0,
  });
  applyPotSoilShader(soilMaterial, true, 'botanical-soil-mat');
  const mesh = new THREE.Mesh(createMoundedSoilGeometry(), soilMaterial);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = POT_HEIGHT - SOIL_SURFACE_DROP;
  mesh.receiveShadow = true;
  return mesh;
}

export function buildModernPot() {
  const group = new THREE.Group();
  const potMesh = createPotBody();
  const { rimFrostMat, rimFrostMesh } = createRimFrost();
  const soilMesh = createSoilBed();
  group.add(potMesh, rimFrostMesh, soilMesh);
  return { group, soilHeight: POT_HEIGHT - PLANT_ROOT_DROP, rimFrostMat, rimFrostMesh };
}
