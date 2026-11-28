import * as THREE from 'three';
import { scene } from './stage.js';

/** Cloud puffs only appear in the Heavy Fog scene, which the app selects only when there is real fog. */
const FOG_CLOUD_LEVEL = { 'heavy-fog': 0.5 };
const FOG_WHITE = new THREE.Color(0xffffff);
const PUFF_COUNT = 24;

function createCloudTexture() {
  const size = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d');
  for (let i = 0; i < 12; i++) {
    const x = size * (0.22 + Math.random() * 0.56);
    const y = size * (0.3 + Math.random() * 0.4);
    const r = size * (0.2 + Math.random() * 0.2);
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.8)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPuff(i, texture) {
  const mat = new THREE.SpriteMaterial({ map: texture, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const puff = new THREE.Sprite(mat);
  const angle = (i / PUFF_COUNT) * Math.PI * 2 + Math.random() * 0.5;
  const radius = 0.5 + Math.random() * 2.6;
  const base = new THREE.Vector3(Math.cos(angle) * radius, 0.15 + Math.random() * 1.9, Math.sin(angle) * radius);
  const size = 2.8 + Math.random() * 2.6;
  puff.scale.set(size, size * 0.7, 1);
  puff.position.copy(base);
  puff.userData = { base, size, speed: 0.08 + Math.random() * 0.12, phase: Math.random() * 6.28, weight: 0.5 + Math.random() * 0.5 };
  puff.renderOrder = 5;
  scene.add(puff);
  return puff;
}

const texture = createCloudTexture();
const puffs = Array.from({ length: PUFF_COUNT }, (_, i) => createPuff(i, texture));
let level = 0;

export function updateFog(regimeId, rate, t) {
  level += ((FOG_CLOUD_LEVEL[regimeId] ?? 0) - level) * rate;
  for (const puff of puffs) {
    const d = puff.userData;
    puff.visible = level > 0.01;
    if (!puff.visible) continue;
    puff.position.set(
      d.base.x + Math.sin(t * d.speed + d.phase) * 0.55,
      d.base.y + Math.sin(t * d.speed * 0.7 + d.phase) * 0.12,
      d.base.z + Math.cos(t * d.speed * 0.8 + d.phase) * 0.35,
    );
    puff.material.opacity = level * d.weight * (0.75 + 0.25 * Math.sin(t * d.speed * 1.3 + d.phase));
    puff.material.color.copy(scene.fog.color).lerp(FOG_WHITE, 0.9);
  }
}
