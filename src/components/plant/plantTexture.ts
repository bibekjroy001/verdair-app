/**
 * Procedural Botanical Leaf & Venation Texture Generator
 * Creates realistic Ficus Elastica leaf textures with prominent midribs,
 * pinnate lateral veins, chlorosis yellowing, and particulate soot deposits.
 */

import * as THREE from 'three';

interface LeafTextureOptions {
  chlorophyllColor: string;
  highlightColor: string;
  shadowColor: string;
  marginBrowning: boolean;
  sootDustOpacity: number;
}

export function createProceduralLeafTexture(options: LeafTextureOptions): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    const fallback = new THREE.CanvasTexture(canvas);
    return fallback;
  }

  // Base background fill with longitudinal gradient
  const bgGrad = ctx.createLinearGradient(0, 0, 0, size);
  bgGrad.addColorStop(0, options.highlightColor);
  bgGrad.addColorStop(0.5, options.chlorophyllColor);
  bgGrad.addColorStop(1, options.shadowColor);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  // Transverse arch gradient (darker near center midrib, vibrant blade)
  const bladeGrad = ctx.createRadialGradient(size / 2, size * 0.45, 20, size / 2, size * 0.5, size * 0.5);
  bladeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
  bladeGrad.addColorStop(0.7, 'rgba(0, 0, 0, 0.05)');
  bladeGrad.addColorStop(1, options.marginBrowning ? 'rgba(92, 45, 12, 0.7)' : 'rgba(0, 0, 0, 0.25)');
  ctx.fillStyle = bladeGrad;
  ctx.fillRect(0, 0, size, size);

  // Central Primary Midrib
  ctx.strokeStyle = options.highlightColor;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(size / 2, size);
  ctx.quadraticCurveTo(size / 2, size * 0.4, size / 2, size * 0.04);
  ctx.stroke();

  // Secondary Pinnate Lateral Veins
  const veinPairs = 14;
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';

  for (let i = 1; i <= veinPairs; i++) {
    const yOrigin = size - (i / (veinPairs + 1)) * (size * 0.9);
    const span = (1 - Math.abs(yOrigin - size * 0.45) / (size * 0.55)) * (size * 0.38);

    // Left lateral vein
    ctx.beginPath();
    ctx.moveTo(size / 2 - 4, yOrigin);
    ctx.quadraticCurveTo(size / 2 - span * 0.5, yOrigin - 25, size / 2 - span, yOrigin - 40);
    ctx.stroke();

    // Right lateral vein
    ctx.beginPath();
    ctx.moveTo(size / 2 + 4, yOrigin);
    ctx.quadraticCurveTo(size / 2 + span * 0.5, yOrigin - 25, size / 2 + span, yOrigin - 40);
    ctx.stroke();
  }

  // Margin chlorosis browning necrotic border if stressed
  if (options.marginBrowning) {
    ctx.lineWidth = 16;
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.65)';
    ctx.strokeRect(8, 8, size - 16, size - 16);
  }

  // Particulate soot spots deposition under smog
  if (options.sootDustOpacity > 0.05) {
    const sootSpots = Math.floor(options.sootDustOpacity * 180);
    ctx.fillStyle = `rgba(28, 25, 23, ${Math.min(0.85, options.sootDustOpacity * 0.9)})`;
    for (let s = 0; s < sootSpots; s++) {
      const sx = 30 + Math.sin(s * 17.3) * (size * 0.42) + size / 2;
      const sy = 30 + Math.cos(s * 29.7) * (size * 0.42) + size / 2;
      const rad = 1.2 + (s % 4) * 1.4;
      ctx.beginPath();
      ctx.arc(sx, sy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return texture;
}
