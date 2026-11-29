// Draws the leaf colour picture (veins on a green gradient) and the matching bumpy-surface picture (normal map).
import * as THREE from 'three';

const TEXTURE_WIDTH = 512;
const TEXTURE_HEIGHT = 1024;
const MIDRIB_X = TEXTURE_WIDTH / 2;
const VEINS_PER_SIDE = 14;
const VEIN_RUN_HEIGHT = 950; // px of canvas height the lateral veins are spread over
const MIN_VEIN_SPAN = 105; // px reach of the shortest lateral vein (at the base and tip)
const VEIN_SPAN_GAIN = 120; // px added to the reach at mid-leaf
const LEAF_GRAIN_SPECKS = 5500;
const MIDRIB_GROOVE_WIDTH = 7; // px, normal-map shading either side of the midrib
const MIDRIB_CONTROL_Y = 500; // the midrib is straight, so this only sets the curve parametrisation
const MIDRIB_TIP_Y = 14; // px from the canvas top

// Colour stops from the leaf base (0) to the tip (1). New growth is lighter.
const MATURE_LEAF_COLORS = [
  [0, '#1c4a22'],
  [0.48, '#296731'],
  [1, '#398140'],
];
const NEW_LEAF_COLORS = [
  [0, '#589e3f'],
  [0.45, '#6db84e'],
  [1, '#84d15e'],
];

function createLeafCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = TEXTURE_WIDTH;
  canvas.height = TEXTURE_HEIGHT;
  return { canvas, context: canvas.getContext('2d') };
}

function clampTexture(texture) {
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

// The colour picture and the normal map must put the veins in the same places, so both use this one list.
// Calls draw(side, startY, span) for every lateral vein, left (-1) then right (1).
function forEachLateralVein(draw) {
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 1; i <= VEINS_PER_SIDE; i++) {
      const fraction = i / (VEINS_PER_SIDE + 2);
      const startY = TEXTURE_HEIGHT - fraction * VEIN_RUN_HEIGHT;
      draw(side, startY, MIN_VEIN_SPAN + Math.sin(fraction * Math.PI) * VEIN_SPAN_GAIN);
    }
  }
}

function strokeLateralVein(context, side, startY, span) {
  context.beginPath();
  context.moveTo(MIDRIB_X, startY);
  context.quadraticCurveTo(MIDRIB_X + side * span * 0.52, startY - 32, MIDRIB_X + side * span, startY - 82);
  context.stroke();
}

function paintLeafGradient(context, isNewLeaf) {
  const gradient = context.createLinearGradient(MIDRIB_X, TEXTURE_HEIGHT, MIDRIB_X, 0);
  const colors = isNewLeaf ? NEW_LEAF_COLORS : MATURE_LEAF_COLORS;
  colors.forEach(([position, color]) => gradient.addColorStop(position, color));
  context.fillStyle = gradient;
  context.fillRect(0, 0, TEXTURE_WIDTH, TEXTURE_HEIGHT);
}

// The leaf folds along its midrib, so the two halves catch light a little differently.
function paintMidribShading(context) {
  const shading = context.createLinearGradient(0, 0, TEXTURE_WIDTH, 0);
  shading.addColorStop(0, 'rgba(0,0,0,0.12)');
  shading.addColorStop(0.47, 'rgba(255,255,255,0.06)');
  shading.addColorStop(0.5, 'rgba(0,0,0,0.09)');
  shading.addColorStop(0.53, 'rgba(255,255,255,0.08)');
  shading.addColorStop(1, 'rgba(0,0,0,0.12)');
  context.fillStyle = shading;
  context.fillRect(0, 0, TEXTURE_WIDTH, TEXTURE_HEIGHT);
}

function paintLeafGrain(context) {
  for (let i = 0; i < LEAF_GRAIN_SPECKS; i++) {
    context.fillStyle = `rgba(255,255,255,${Math.random() * 0.035})`;
    context.fillRect(Math.random() * TEXTURE_WIDTH, Math.random() * TEXTURE_HEIGHT, 2, 2);
  }
}

function fillLeafBase(context, isNewLeaf) {
  paintLeafGradient(context, isNewLeaf);
  paintMidribShading(context);
  paintLeafGrain(context);
}

// Two short side veins that branch off a lateral vein.
function drawVeinBranchlets(context, side, startY, span) {
  for (let branch = 1; branch <= 2; branch++) {
    const branchX = MIDRIB_X + side * span * (branch * 0.38);
    const branchY = startY - 26 * branch;
    context.beginPath();
    context.moveTo(branchX, branchY);
    context.lineTo(branchX + side * 24, branchY - 26);
    context.stroke();
  }
}

function drawLeafVeins(context, isNewLeaf) {
  context.lineCap = 'round';
  context.strokeStyle = isNewLeaf ? '#a5e087' : '#519655';
  context.lineWidth = 7.5;
  context.beginPath();
  context.moveTo(MIDRIB_X, TEXTURE_HEIGHT);
  context.quadraticCurveTo(MIDRIB_X, MIDRIB_CONTROL_Y, MIDRIB_X, MIDRIB_TIP_Y);
  context.stroke();

  forEachLateralVein((side, startY, span) => {
    context.strokeStyle = isNewLeaf ? 'rgba(195, 245, 168, 0.68)' : 'rgba(124, 200, 130, 0.64)';
    context.lineWidth = 2.6;
    strokeLateralVein(context, side, startY, span);

    context.strokeStyle = isNewLeaf ? 'rgba(195, 245, 168, 0.34)' : 'rgba(124, 200, 130, 0.32)';
    context.lineWidth = 1.25;
    drawVeinBranchlets(context, side, startY, span);
  });
}

export function createLeafCanvasTexture(isNewLeaf = false) {
  const { canvas, context } = createLeafCanvas();
  fillLeafBase(context, isNewLeaf);
  drawLeafVeins(context, isNewLeaf);
  const texture = clampTexture(new THREE.CanvasTexture(canvas));
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// A normal map stores the direction a surface faces as colour. This one makes the midrib look grooved and the veins raised.
export function createLeafNormalMap() {
  const { canvas, context } = createLeafCanvas();
  context.fillStyle = 'rgb(128,128,255)'; // flat surface
  context.fillRect(0, 0, TEXTURE_WIDTH, TEXTURE_HEIGHT);

  context.fillStyle = 'rgb(102,128,232)';
  context.fillRect(MIDRIB_X - MIDRIB_GROOVE_WIDTH, 0, MIDRIB_GROOVE_WIDTH, TEXTURE_HEIGHT);
  context.fillStyle = 'rgb(154,128,232)';
  context.fillRect(MIDRIB_X, 0, MIDRIB_GROOVE_WIDTH, TEXTURE_HEIGHT);

  context.lineWidth = 3;
  context.lineCap = 'round';
  forEachLateralVein((side, startY, span) => {
    context.strokeStyle = side < 0 ? 'rgba(104,114,255,0.55)' : 'rgba(152,114,255,0.55)';
    strokeLateralVein(context, side, startY, span);
  });
  return clampTexture(new THREE.CanvasTexture(canvas));
}
