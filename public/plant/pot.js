import * as THREE from 'three';
import { createContactShadowTexture, createFrostRimeTexture } from './textures.js';
import { scene } from './stage.js';
import { applyPotSoilShader } from './potShader.js';

export const contactShadowMat = new THREE.MeshBasicMaterial({
  map: createContactShadowTexture(),
  transparent: true,
  opacity: 0.24,
  depthWrite: false,
});
const contactShadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), contactShadowMat);
contactShadowMesh.rotation.x = -Math.PI / 2;
contactShadowMesh.position.y = 0.002;
scene.add(contactShadowMesh);

const TEXTURE_SIZE = 512;
const POT_HEIGHT = 0.85;
const SOIL_RADIUS = 0.44;
const LATHE_SEGMENTS = 72;

function createSrgbCanvasTexture(draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = TEXTURE_SIZE;
  draw(canvas.getContext('2d'));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawTerracotta(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, TEXTURE_SIZE);
  grad.addColorStop(0, '#c9714f');
  grad.addColorStop(0.5, '#ba613f');
  grad.addColorStop(1, '#984426');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);

  for (let y = 0; y < TEXTURE_SIZE; y += 3) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.random() * 0.018})`;
    ctx.fillRect(0, y, TEXTURE_SIZE, 1);
  }
  for (let i = 0; i < 3600; i++) {
    ctx.fillStyle = Math.random() > 0.5
      ? `rgba(255, 232, 210, ${Math.random() * 0.045})`
      : `rgba(45, 18, 8, ${Math.random() * 0.045})`;
    ctx.fillRect(Math.random() * TEXTURE_SIZE, Math.random() * TEXTURE_SIZE, 1.5, 1.5);
  }
}

function drawSoil(ctx) {
  ctx.fillStyle = '#21160e';
  ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  for (let i = 0; i < 4200; i++) {
    const rnd = Math.random();
    ctx.fillStyle = rnd > 0.94 ? '#6e6459' : rnd > 0.6 ? '#352214' : rnd > 0.3 ? '#140c06' : '#2a1c11';
    ctx.beginPath();
    ctx.arc(Math.random() * TEXTURE_SIZE, Math.random() * TEXTURE_SIZE, Math.random() * 2.8 + 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function createLatheMesh(points, material) {
  const profile = points.map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.Mesh(new THREE.LatheGeometry(profile, LATHE_SEGMENTS), material);
}

function createPotBody() {
  const potMat = new THREE.MeshStandardMaterial({
    map: createSrgbCanvasTexture(drawTerracotta),
    roughness: 0.74,
    metalness: 0.02,
  });
  applyPotSoilShader(potMat, false, 'botanical-pot-mat');
  const h = POT_HEIGHT;
  const mesh = createLatheMesh([
    [0.34, 0.0],
    [0.35, 0.03],
    [0.40, 0.3],
    [0.45, 0.65],
    [0.47, h - 0.04],
    [0.49, h - 0.01],
    [0.485, h],
    [0.44, h],
    [0.43, h - 0.12],
  ], potMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, potMat };
}

// Delicate crystalline frost rime hugging the terracotta rim
function createRimFrost() {
  const h = POT_HEIGHT;
  const rimFrostMat = new THREE.MeshStandardMaterial({
    map: createFrostRimeTexture(),
    color: 0xf4fbff,
    transparent: true,
    opacity: 0,
    roughness: 0.28,
    metalness: 0.06,
    depthWrite: false,
  });
  const rimFrostMesh = createLatheMesh([
    [0.470, h - 0.042],
    [0.492, h - 0.01],
    [0.486, h + 0.003],
    [0.438, h + 0.003],
    [0.432, h - 0.036],
  ], rimFrostMat);
  rimFrostMesh.visible = false;
  return { rimFrostMat, rimFrostMesh };
}

function createMoundedSoilGeometry() {
  const geo = new THREE.RingGeometry(0.001, SOIL_RADIUS, 56, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const r = Math.hypot(x, y) / SOIL_RADIUS;
    pos.setZ(i, 0.028 * (1 - r * r) + Math.sin(x * 19 + y * 17) * 0.004 * (1 - r * 0.6));
  }
  geo.computeVertexNormals();
  return geo;
}

function createSoilBed() {
  const soilMat = new THREE.MeshStandardMaterial({
    map: createSrgbCanvasTexture(drawSoil),
    roughness: 0.94,
    metalness: 0.0,
  });
  applyPotSoilShader(soilMat, true, 'botanical-soil-mat');
  const mesh = new THREE.Mesh(createMoundedSoilGeometry(), soilMat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = POT_HEIGHT - 0.055;
  mesh.receiveShadow = true;
  return { mesh, soilMat };
}

export function buildModernPot() {
  const group = new THREE.Group();
  const { mesh: potMesh, potMat } = createPotBody();
  const { rimFrostMat, rimFrostMesh } = createRimFrost();
  const { mesh: soilMesh, soilMat } = createSoilBed();
  group.add(potMesh, rimFrostMesh, soilMesh);
  return { group, soilHeight: POT_HEIGHT - 0.038, potMat, soilMat, rimFrostMat, rimFrostMesh };
}
