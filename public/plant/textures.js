import * as THREE from 'three';

const FROST_W = 1024;
const FROST_H = 256;
const FROST_NEEDLES = 1600;

export function createContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  g.addColorStop(0, 'rgba(15, 23, 42, 0.88)');
  g.addColorStop(0.36, 'rgba(15, 23, 42, 0.44)');
  g.addColorStop(0.68, 'rgba(15, 23, 42, 0.12)');
  g.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

// Soft icy band along the upper rim profile
function drawFrostBand(ctx) {
  const band = ctx.createLinearGradient(0, 0, 0, FROST_H);
  band.addColorStop(0.0, 'rgba(232, 246, 255, 0)');
  band.addColorStop(0.28, 'rgba(235, 248, 255, 0.28)');
  band.addColorStop(0.46, 'rgba(245, 252, 255, 0.68)');
  band.addColorStop(0.60, 'rgba(235, 248, 255, 0.30)');
  band.addColorStop(1.0, 'rgba(232, 246, 255, 0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, FROST_W, FROST_H);
}

// Fine dendritic crystal barbs branching off a needle
function drawCrystalBarbs(ctx, mx, my, angle, len) {
  const barbLen = len * 0.42;
  for (const side of [-1, 1]) {
    const barbAngle = angle + side * 0.65;
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(mx + Math.cos(barbAngle) * barbLen, my + Math.sin(barbAngle) * barbLen);
    ctx.stroke();
  }
}

function drawIceNeedle(ctx) {
  const x = Math.random() * FROST_W;
  const cy = FROST_H * (0.28 + Math.random() * 0.42);
  const centerWeight = 1 - Math.abs(cy - FROST_H * 0.46) / (FROST_H * 0.28);
  if (Math.random() > Math.max(0.15, centerWeight)) return;

  const len = 4 + Math.random() * 14 * centerWeight;
  const angle = (Math.random() - 0.5) * Math.PI * 0.85 - Math.PI / 2;
  const dx = Math.cos(angle) * len;
  const dy = Math.sin(angle) * len;

  ctx.strokeStyle = `rgba(248, 253, 255, ${0.24 + Math.random() * 0.48})`;
  ctx.lineWidth = 0.65 + Math.random() * 0.8;
  ctx.beginPath();
  ctx.moveTo(x, cy);
  ctx.lineTo(x + dx, cy + dy);
  ctx.stroke();

  if (len > 7) drawCrystalBarbs(ctx, x + dx * 0.55, cy + dy * 0.55, angle, len);
}

export function createFrostRimeTexture() {
  const c = document.createElement('canvas');
  c.width = FROST_W;
  c.height = FROST_H;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, FROST_W, FROST_H);
  drawFrostBand(ctx);

  ctx.lineCap = 'round';
  for (let i = 0; i < FROST_NEEDLES; i++) drawIceNeedle(ctx);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}