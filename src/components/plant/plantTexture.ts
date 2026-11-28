/**
 * Procedural Botanical Leaf & Venation Texture Generator
 * Creates photorealistic indoor houseplant (Ficus Elastica / Peace Lily) textures
 * with realistic midribs, pinnate lateral venation, epidermal cellular depth,
 * and natural waxy leaf blade gradients.
 */

import * as THREE from 'three';

interface LeafTextureOptions {
  chlorophyllColor: string;
  highlightColor: string;
  shadowColor: string;
  marginBrowning: boolean;
  sootDustOpacity: number;
}

function drawVeins(ctx: CanvasRenderingContext2D, size: number): void {
  // Central Primary Midrib Vein
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#cbf7bc';
  ctx.lineWidth = 20;
  ctx.shadowColor = 'rgba(0,0,0,0.3)';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(size / 2, size);
  ctx.bezierCurveTo(size / 2 + 10, size * 0.6, size / 2 - 10, size * 0.3, size / 2, size * 0.03);
  ctx.stroke();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#f0fdf4';
  ctx.shadowBlur = 0;
  ctx.stroke();
  ctx.restore();

  // Secondary Pinnate Lateral Veins (22 pairs)
  const veinPairs = 22;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 1; i <= veinPairs; i++) {
    const t = i / (veinPairs + 1);
    const yOrigin = size * (1 - t * 0.94);
    const widthFactor = Math.sin(t * Math.PI);
    const span = widthFactor * size * 0.44;
    const angleUp = size * 0.055 + t * size * 0.04; // veins angle upward more near tip
    const alpha = 0.35 + widthFactor * 0.3;
    ctx.strokeStyle = `rgba(187, 247, 208, ${alpha})`;
    ctx.lineWidth = 2.5 + widthFactor * 1.8;

    // Left lateral vein
    ctx.beginPath();
    ctx.moveTo(size / 2 - 7, yOrigin);
    ctx.quadraticCurveTo(size / 2 - span * 0.5, yOrigin - angleUp, size / 2 - span, yOrigin - angleUp * 1.6);
    ctx.stroke();

    // Right lateral vein
    ctx.beginPath();
    ctx.moveTo(size / 2 + 7, yOrigin);
    ctx.quadraticCurveTo(size / 2 + span * 0.5, yOrigin - angleUp, size / 2 + span, yOrigin - angleUp * 1.6);
    ctx.stroke();

    // Tertiary veins off each lateral
    if (span > 80) {
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = `rgba(187, 247, 208, ${alpha * 0.5})`;
      for (let j = 1; j <= 3; j++) {
        const jt = j / 4;
        const bx = size / 2 - span * jt;
        const by = yOrigin - angleUp * jt * 1.6;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx - span * 0.14, by - size * 0.025);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(size - bx, by);
        ctx.lineTo(size - bx + span * 0.14, by - size * 0.025);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

export function createProceduralLeafTexture(options: LeafTextureOptions): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (!ctx) return new THREE.CanvasTexture(canvas);

  // 1. Rich layered base gradient
  const bgGrad = ctx.createLinearGradient(0, size, 0, 0);
  bgGrad.addColorStop(0.0, '#0f2c0e');
  bgGrad.addColorStop(0.12, '#193f18');
  bgGrad.addColorStop(0.3, options.shadowColor);
  bgGrad.addColorStop(0.6, options.chlorophyllColor);
  bgGrad.addColorStop(0.88, options.highlightColor);
  bgGrad.addColorStop(1.0, '#ccfcd6');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  // 2. Transverse keel shading
  const transGrad = ctx.createLinearGradient(0, 0, size, 0);
  transGrad.addColorStop(0.0,  'rgba(0,0,0,0.28)');
  transGrad.addColorStop(0.44, 'rgba(255,255,255,0.09)');
  transGrad.addColorStop(0.50, 'rgba(0,0,0,0.14)');
  transGrad.addColorStop(0.56, 'rgba(255,255,255,0.15)');
  transGrad.addColorStop(1.0,  'rgba(0,0,0,0.28)');
  ctx.fillStyle = transGrad;
  ctx.fillRect(0, 0, size, size);

  // 3. Subtle epidermal cell texture noise
  ctx.save();
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 2 + Math.random() * 5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${0.012 + Math.random() * 0.018})`;
    ctx.fill();
  }
  ctx.restore();

  // 4. Waxy specular highlight strip (cuticle sheen)
  const sheen = ctx.createLinearGradient(size * 0.28, 0, size * 0.55, 0);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.11)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, size, size);

  // 5. Veins
  drawVeins(ctx, size);

  // 6. Soot / dust layer
  if (options.sootDustOpacity > 0.05) {
    ctx.save();
    ctx.globalAlpha = options.sootDustOpacity * 0.6;
    const dustGrad = ctx.createRadialGradient(size * 0.5, size * 0.4, 0, size * 0.5, size * 0.4, size * 0.5);
    dustGrad.addColorStop(0, 'rgba(80,70,60,0.5)');
    dustGrad.addColorStop(1, 'rgba(80,70,60,0)');
    ctx.fillStyle = dustGrad;
    ctx.fillRect(0, 0, size, size);
    ctx.restore();
  }

  // 7. Edge browning or translucent glow
  const edgeR = ctx.createRadialGradient(size / 2, size / 2, size * 0.35, size / 2, size / 2, size * 0.52);
  edgeR.addColorStop(0, 'rgba(0,0,0,0)');
  edgeR.addColorStop(0.82, 'rgba(0,0,0,0)');
  edgeR.addColorStop(1.0, options.marginBrowning ? 'rgba(140,80,10,0.5)' : 'rgba(200,255,210,0.14)');
  ctx.fillStyle = edgeR;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

/** Procedural normal map baking veins as ridges for depth illusion */
export function createLeafNormalMap(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Flat normal base = (128, 128, 255) = pointing straight out
  ctx.fillStyle = 'rgb(128,128,255)';
  ctx.fillRect(0, 0, size, size);

  // Central midrib ridge — normal tilts left of center (redder = +X), right (+green)
  const ridgeWidth = 20;
  for (let y = 0; y < size; y++) {
    // Left side of midrib: normal tilts right → lower red
    ctx.fillStyle = 'rgb(100,128,220)';
    ctx.fillRect(size / 2 - ridgeWidth, y, ridgeWidth, 1);
    // Right side of midrib: normal tilts left → higher red
    ctx.fillStyle = 'rgb(155,128,220)';
    ctx.fillRect(size / 2, y, ridgeWidth, 1);
  }

  // Lateral vein ridges
  const veinPairs = 22;
  ctx.save();
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (let i = 1; i <= veinPairs; i++) {
    const t = i / (veinPairs + 1);
    const yOrigin = size * (1 - t * 0.94);
    const widthFactor = Math.sin(t * Math.PI);
    const span = widthFactor * size * 0.44;
    const angleUp = size * 0.055 + t * size * 0.04;

    ctx.strokeStyle = 'rgba(100,100,255,0.6)';
    ctx.beginPath();
    ctx.moveTo(size / 2 - 7, yOrigin);
    ctx.quadraticCurveTo(size / 2 - span * 0.5, yOrigin - angleUp, size / 2 - span, yOrigin - angleUp * 1.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(size / 2 + 7, yOrigin);
    ctx.quadraticCurveTo(size / 2 + span * 0.5, yOrigin - angleUp, size / 2 + span, yOrigin - angleUp * 1.6);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}
