import * as THREE from 'three';

const TEX_W = 512;
const TEX_H = 1024;
const MIDRIB_X = TEX_W / 2;
const VEINS_PER_SIDE = 14;

function createLeafCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  return { canvas, ctx: canvas.getContext('2d') };
}

function clampTexture(texture) {
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

// Calls draw(side, startY, span) for every lateral vein, left (-1) then right (1)
function forEachLateralVein(draw) {
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 1; i <= VEINS_PER_SIDE; i++) {
      const frac = i / (VEINS_PER_SIDE + 2);
      draw(side, TEX_H - frac * 950, 105 + Math.sin(frac * Math.PI) * 120);
    }
  }
}

function strokeLateralVein(ctx, side, startY, span) {
  ctx.beginPath();
  ctx.moveTo(MIDRIB_X, startY);
  ctx.quadraticCurveTo(MIDRIB_X + side * span * 0.52, startY - 32, MIDRIB_X + side * span, startY - 82);
  ctx.stroke();
}

function fillLeafBase(ctx, isNewLeaf) {
  const baseGrad = ctx.createLinearGradient(MIDRIB_X, TEX_H, MIDRIB_X, 0);
  const stops = isNewLeaf
    ? [[0, '#589e3f'], [0.45, '#6db84e'], [1, '#84d15e']]
    : [[0, '#1c4a22'], [0.48, '#296731'], [1, '#398140']];
  stops.forEach(([at, color]) => baseGrad.addColorStop(at, color));
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, TEX_W, TEX_H);

  const keelGrad = ctx.createLinearGradient(0, 0, TEX_W, 0);
  keelGrad.addColorStop(0, 'rgba(0,0,0,0.12)');
  keelGrad.addColorStop(0.47, 'rgba(255,255,255,0.06)');
  keelGrad.addColorStop(0.50, 'rgba(0,0,0,0.09)');
  keelGrad.addColorStop(0.53, 'rgba(255,255,255,0.08)');
  keelGrad.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = keelGrad;
  ctx.fillRect(0, 0, TEX_W, TEX_H);

  for (let i = 0; i < 5500; i++) {
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.035})`;
    ctx.fillRect(Math.random() * TEX_W, Math.random() * TEX_H, 2, 2);
  }
}

function drawVeinBranchlets(ctx, side, startY, span) {
  for (let t = 1; t <= 2; t++) {
    const bx = MIDRIB_X + side * span * (t * 0.38);
    const by = startY - 26 * t;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + side * 24, by - 26);
    ctx.stroke();
  }
}

function drawLeafVeins(ctx, isNewLeaf) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = isNewLeaf ? '#a5e087' : '#519655';
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.moveTo(MIDRIB_X, TEX_H);
  ctx.quadraticCurveTo(MIDRIB_X, 500, MIDRIB_X, 14);
  ctx.stroke();

  forEachLateralVein((side, startY, span) => {
    ctx.strokeStyle = isNewLeaf ? 'rgba(195, 245, 168, 0.68)' : 'rgba(124, 200, 130, 0.64)';
    ctx.lineWidth = 2.6;
    strokeLateralVein(ctx, side, startY, span);

    ctx.strokeStyle = isNewLeaf ? 'rgba(195, 245, 168, 0.34)' : 'rgba(124, 200, 130, 0.32)';
    ctx.lineWidth = 1.25;
    drawVeinBranchlets(ctx, side, startY, span);
  });
}

export function createLeafCanvasTexture(isNewLeaf = false) {
  const { canvas, ctx } = createLeafCanvas();
  fillLeafBase(ctx, isNewLeaf);
  drawLeafVeins(ctx, isNewLeaf);
  const texture = clampTexture(new THREE.CanvasTexture(canvas));
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createLeafNormalMap() {
  const { canvas, ctx } = createLeafCanvas();
  ctx.fillStyle = 'rgb(128,128,255)';
  ctx.fillRect(0, 0, TEX_W, TEX_H);

  ctx.fillStyle = 'rgb(102,128,232)';
  ctx.fillRect(249, 0, 7, TEX_H);
  ctx.fillStyle = 'rgb(154,128,232)';
  ctx.fillRect(256, 0, 7, TEX_H);

  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  forEachLateralVein((side, startY, span) => {
    ctx.strokeStyle = side < 0 ? 'rgba(104,114,255,0.55)' : 'rgba(152,114,255,0.55)';
    strokeLateralVein(ctx, side, startY, span);
  });
  return clampTexture(new THREE.CanvasTexture(canvas));
}