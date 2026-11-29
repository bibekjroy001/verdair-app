// Draws the two small textures used by the pot: the soft shadow under it and the frost on its rim.
import * as THREE from 'three';

const FROST_WIDTH = 1024; // px, wraps around the rim
const FROST_HEIGHT = 256;
const FROST_NEEDLES = 1600;
const BARB_MIN_NEEDLE_LENGTH = 7; // px; shorter needles stay unbranched
const BARB_LENGTH_SHARE = 0.42; // a barb is this fraction of its needle
const BARB_SPREAD_ANGLE = 0.65; // radians either side of the needle
const BARB_START_SHARE = 0.55; // barbs start this far along the needle
const SHADOW_SIZE = 256; // px
const SHADOW_CORE_RADIUS = 18; // darkest disc, px
const SHADOW_FADE_RADIUS = 124; // shadow is fully transparent from here, px

export function createContactShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHADOW_SIZE;
  const context = canvas.getContext('2d');
  const centre = SHADOW_SIZE / 2;
  const gradient = context.createRadialGradient(centre, centre, SHADOW_CORE_RADIUS, centre, centre, SHADOW_FADE_RADIUS);
  gradient.addColorStop(0, 'rgba(15, 23, 42, 0.88)');
  gradient.addColorStop(0.36, 'rgba(15, 23, 42, 0.44)');
  gradient.addColorStop(0.68, 'rgba(15, 23, 42, 0.12)');
  gradient.addColorStop(1, 'rgba(15, 23, 42, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, SHADOW_SIZE, SHADOW_SIZE);
  return new THREE.CanvasTexture(canvas);
}

// A soft icy band along the upper edge of the rim; the needles are drawn on top of it.
function drawFrostBand(context) {
  const band = context.createLinearGradient(0, 0, 0, FROST_HEIGHT);
  band.addColorStop(0.0, 'rgba(232, 246, 255, 0)');
  band.addColorStop(0.28, 'rgba(235, 248, 255, 0.28)');
  band.addColorStop(0.46, 'rgba(245, 252, 255, 0.68)');
  band.addColorStop(0.6, 'rgba(235, 248, 255, 0.30)');
  band.addColorStop(1.0, 'rgba(232, 246, 255, 0)');
  context.fillStyle = band;
  context.fillRect(0, 0, FROST_WIDTH, FROST_HEIGHT);
}

// Two thin side branches that make a needle look like a frost crystal.
// `needle` holds the branch point (x, y), the needle's angle and the needle's length.
function drawCrystalBarbs(context, needle) {
  const barbLength = needle.length * BARB_LENGTH_SHARE;
  for (const side of [-1, 1]) {
    const barbAngle = needle.angle + side * BARB_SPREAD_ANGLE;
    context.beginPath();
    context.moveTo(needle.x, needle.y);
    context.lineTo(needle.x + Math.cos(barbAngle) * barbLength, needle.y + Math.sin(barbAngle) * barbLength);
    context.stroke();
  }
}

// Needles are most likely and longest in the middle of the band, where the frost is thickest.
function drawIceNeedle(context) {
  const x = Math.random() * FROST_WIDTH;
  const y = FROST_HEIGHT * (0.28 + Math.random() * 0.42);
  const centerWeight = 1 - Math.abs(y - FROST_HEIGHT * 0.46) / (FROST_HEIGHT * 0.28);
  if (Math.random() > Math.max(0.15, centerWeight)) return;

  const needleLength = 4 + Math.random() * 14 * centerWeight;
  const angle = (Math.random() - 0.5) * Math.PI * 0.85 - Math.PI / 2;
  const tipOffsetX = Math.cos(angle) * needleLength;
  const tipOffsetY = Math.sin(angle) * needleLength;

  context.strokeStyle = `rgba(248, 253, 255, ${0.24 + Math.random() * 0.48})`;
  context.lineWidth = 0.65 + Math.random() * 0.8;
  context.beginPath();
  context.moveTo(x, y);
  context.lineTo(x + tipOffsetX, y + tipOffsetY);
  context.stroke();

  if (needleLength <= BARB_MIN_NEEDLE_LENGTH) return;
  const branchPoint = {
    x: x + tipOffsetX * BARB_START_SHARE,
    y: y + tipOffsetY * BARB_START_SHARE,
    angle,
    length: needleLength,
  };
  drawCrystalBarbs(context, branchPoint);
}

export function createFrostRimeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = FROST_WIDTH;
  canvas.height = FROST_HEIGHT;
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, FROST_WIDTH, FROST_HEIGHT);
  drawFrostBand(context);

  context.lineCap = 'round';
  for (let i = 0; i < FROST_NEEDLES; i++) drawIceNeedle(context);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}
