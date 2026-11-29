// Soft cloud sprites that drift around the plant in the Heavy Fog scene.
import * as THREE from 'three';
import { scene } from './stage.js';

/** Cloud puffs only appear in the Heavy Fog scene, which the app selects only when there is real fog. */
const FOG_CLOUD_LEVEL = { 'heavy-fog': 0.5 };
const FOG_WHITE = new THREE.Color(0xffffff);
const PUFF_COUNT = 24;
const PUFF_VISIBLE_LEVEL = 0.01;
const PUFF_RENDER_ORDER = 5; // draws after the plant so the cloud overlaps it
const CLOUD_TEXTURE_SIZE = 256; // px
const CLOUD_BLOBS_PER_TEXTURE = 12;
const TWO_PI = Math.PI * 2;

// One cloud picture made of overlapping soft white blobs. All puffs share it.
function createCloudTexture() {
  const size = CLOUD_TEXTURE_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  for (let i = 0; i < CLOUD_BLOBS_PER_TEXTURE; i++) {
    const x = size * (0.22 + Math.random() * 0.56);
    const y = size * (0.3 + Math.random() * 0.4);
    const radius = size * (0.2 + Math.random() * 0.2);
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, 'rgba(255,255,255,0.8)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createPuffMaterial(texture) {
  return new THREE.SpriteMaterial({
    map: texture,
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });
}

// Puffs are spread evenly around the plant, with some randomness so they do not look like a ring.
function randomPuffHome(index) {
  const angle = (index / PUFF_COUNT) * TWO_PI + Math.random() * 0.5;
  const radius = 0.5 + Math.random() * 2.6;
  return new THREE.Vector3(Math.cos(angle) * radius, 0.15 + Math.random() * 1.9, Math.sin(angle) * radius);
}

function createPuff(index, texture) {
  const puff = new THREE.Sprite(createPuffMaterial(texture));
  const base = randomPuffHome(index);
  const size = 2.8 + Math.random() * 2.6;
  puff.scale.set(size, size * 0.7, 1);
  puff.position.copy(base);
  puff.userData = {
    base,
    speed: 0.08 + Math.random() * 0.12,
    phase: Math.random() * TWO_PI,
    weight: 0.5 + Math.random() * 0.5,
  };
  puff.renderOrder = PUFF_RENDER_ORDER;
  scene.add(puff);
  return puff;
}

const cloudTexture = createCloudTexture();
const puffs = Array.from({ length: PUFF_COUNT }, (_, index) => createPuff(index, cloudTexture));
let cloudLevel = 0;

// Each puff sways around its home spot and slowly breathes in and out of view.
function drift(puff, elapsed) {
  const { base, speed, phase, weight } = puff.userData;
  puff.position.set(
    base.x + Math.sin(elapsed * speed + phase) * 0.55,
    base.y + Math.sin(elapsed * speed * 0.7 + phase) * 0.12,
    base.z + Math.cos(elapsed * speed * 0.8 + phase) * 0.35,
  );
  puff.material.opacity = cloudLevel * weight * (0.75 + 0.25 * Math.sin(elapsed * speed * 1.3 + phase));
  puff.material.color.copy(scene.fog.color).lerp(FOG_WHITE, 0.9);
}

export function updateFog(regimeId, rate, elapsed) {
  cloudLevel += ((FOG_CLOUD_LEVEL[regimeId] ?? 0) - cloudLevel) * rate;
  for (const puff of puffs) {
    puff.visible = cloudLevel > PUFF_VISIBLE_LEVEL;
    if (puff.visible) drift(puff, elapsed);
  }
}
