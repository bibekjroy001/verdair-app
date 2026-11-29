// Weather particles: floating motes (haze, mist, ice specks) and fast streaks (rain, dust).
import * as THREE from 'three';

const MOTE_COUNT = 200;
const STREAK_COUNT = 175;
const OPACITY_VISIBLE = 0.008; // below this a particle layer is hidden instead of drawn invisibly
const FADE_PER_SECOND = 7.5;
const SPRITE_SIZE = 64; // px, side of the square soft-dot texture
const MOTE_START_SIZE = 0.25; // world units; the first weather scene sets the real size

// Spawn volume (width x height x depth) in world units, centred on the plant
const MOTE_VOLUME = { x: 6.5, y: 3.8, z: 5.2, minY: 0.05 };
const STREAK_VOLUME = { x: 6.8, y: 4.4, z: 4.8 };
// Particles leaving these bounds wrap to the opposite side
const MOTE_BOUNDS = { x: 3.4, maxY: 3.9, wrapToMaxY: 3.7, minY: 0.02, wrapToMinY: 0.08 };
const STREAK_BOUNDS = { x: 3.6, maxY: 4.4, wrapToMaxY: 4.3, wrapToMinY: 0.1 };

// vx, vy, vz: streak velocity in world units per second; tailSeconds: seconds of motion drawn as the tail
const STREAK_STYLES = {
  rain: { opacity: 0.34, head: '#8ec4ea', tail: '#e6f3fc', vx: 0.85, vy: -8.6, vz: 0.12, tailSeconds: 0.038 },
  dust: { opacity: 0.32, head: '#cfa56e', tail: '#ebd6b8', vx: 9.2, vy: -0.42, vz: 0.65, tailSeconds: 0.046 },
};

// Reused by every streak, so moving 175 streaks does not create 175 objects per frame.
const streakStep = { x: 0, y: 0, z: 0 };

// A soft white dot that fades out towards its edge, so particles do not look like hard squares.
function createSoftParticleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SPRITE_SIZE;
  const context = canvas.getContext('2d');
  const half = SPRITE_SIZE / 2;
  const gradient = context.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  gradient.addColorStop(0.7, 'rgba(255,255,255,0.12)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  return new THREE.CanvasTexture(canvas);
}

// Soft haze / mist / ice-crystal motes (hidden cleanly in Clear Breeze, Summer Heat, Fresh Rain)
function createMotes() {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(MOTE_COUNT * 3);
  const seeds = new Float32Array(MOTE_COUNT); // each mote wobbles out of step with the others
  for (let i = 0; i < MOTE_COUNT; i++) {
    positions[i * 3] = (Math.random() - 0.5) * MOTE_VOLUME.x;
    positions[i * 3 + 1] = Math.random() * MOTE_VOLUME.y + MOTE_VOLUME.minY;
    positions[i * 3 + 2] = (Math.random() - 0.5) * MOTE_VOLUME.z;
    seeds[i] = Math.random() * 100;
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    map: createSoftParticleTexture(),
    color: 0xffffff,
    size: MOTE_START_SIZE,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const targetColor = new THREE.Color(); // scratch colour for easing towards the scene's mote colour
  return { points: new THREE.Points(geometry, material), geometry, material, seeds, targetColor };
}

// Soft translucent streaks for Fresh Rain & Dust Storm (with subtle per-vertex fade)
function createStreaks() {
  const geometry = new THREE.BufferGeometry();
  const anchors = new Float32Array(STREAK_COUNT * 3); // the head of each streak
  const speeds = new Float32Array(STREAK_COUNT);
  for (let i = 0; i < STREAK_COUNT; i++) {
    anchors[i * 3] = (Math.random() - 0.5) * STREAK_VOLUME.x;
    anchors[i * 3 + 1] = Math.random() * STREAK_VOLUME.y;
    anchors[i * 3 + 2] = (Math.random() - 0.5) * STREAK_VOLUME.z;
    speeds[i] = 0.72 + Math.random() * 0.55;
  }
  // Two vertices per streak: head and tail
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STREAK_COUNT * 6), 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(STREAK_COUNT * 6), 3));
  const material = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const colors = { head: new THREE.Color(), tail: new THREE.Color() };
  return { lines: new THREE.LineSegments(geometry, material), geometry, material, anchors, speeds, colors };
}

// `frame` holds this frame's delta (seconds), elapsed (total seconds) and fadeRate (how fast layers fade in or out).
function driftMotes(motes, frame, config) {
  const { delta, elapsed } = frame;
  const positions = motes.geometry.attributes.position.array;
  for (let i = 0; i < MOTE_COUNT; i++) {
    const x = i * 3;
    const seed = motes.seeds[i];
    positions[x] += (config.vx + Math.sin(elapsed * 0.7 + seed) * 0.09) * delta;
    positions[x + 1] += (config.vy + Math.cos(elapsed * 0.9 + seed) * 0.05) * delta;
    positions[x + 2] += Math.sin(elapsed * 0.5 + seed * 1.3) * 0.06 * delta;

    if (positions[x] > MOTE_BOUNDS.x) positions[x] = -MOTE_BOUNDS.x;
    if (positions[x] < -MOTE_BOUNDS.x) positions[x] = MOTE_BOUNDS.x;
    if (positions[x + 1] > MOTE_BOUNDS.maxY) positions[x + 1] = MOTE_BOUNDS.wrapToMinY;
    if (positions[x + 1] < MOTE_BOUNDS.minY) positions[x + 1] = MOTE_BOUNDS.wrapToMaxY;
  }
  motes.geometry.attributes.position.needsUpdate = true;
}

function updateMotes(motes, config, frame) {
  const { material, points, targetColor } = motes;
  targetColor.set(config.color);
  material.color.lerp(targetColor, frame.fadeRate);
  material.size += (config.size - material.size) * frame.fadeRate;
  material.opacity += (config.opacity - material.opacity) * frame.fadeRate;
  points.visible = material.opacity > OPACITY_VISIBLE;
  if (points.visible) driftMotes(motes, frame, config);
}

// Moves one streak head by `step` and wraps it to the other side when it leaves the box.
function advanceStreakAnchor(anchors, offset, step) {
  anchors[offset] += step.x;
  anchors[offset + 1] += step.y;
  anchors[offset + 2] += step.z;

  if (anchors[offset] > STREAK_BOUNDS.x) anchors[offset] = -STREAK_BOUNDS.x;
  if (anchors[offset] < -STREAK_BOUNDS.x) anchors[offset] = STREAK_BOUNDS.x;
  if (anchors[offset + 1] < 0.0) anchors[offset + 1] = STREAK_BOUNDS.wrapToMaxY;
  if (anchors[offset + 1] > STREAK_BOUNDS.maxY) anchors[offset + 1] = STREAK_BOUNDS.wrapToMinY;
}

// Vertex 1 is the head. Vertex 2 is the tail, which trails behind the head against the direction of travel.
function writeStreakVertices(streaks, i, style, speed) {
  const { anchors, geometry } = streaks;
  const { vx, vy, vz, tailSeconds } = style;
  const head = i * 3;
  const vertex = i * 6;
  const positions = geometry.attributes.position.array;
  positions[vertex] = anchors[head];
  positions[vertex + 1] = anchors[head + 1];
  positions[vertex + 2] = anchors[head + 2];
  positions[vertex + 3] = anchors[head] - vx * speed * tailSeconds;
  positions[vertex + 4] = anchors[head + 1] - vy * speed * tailSeconds;
  positions[vertex + 5] = anchors[head + 2] - vz * speed * tailSeconds;
}

function writeStreakSegment(streaks, i, style, delta) {
  const speed = streaks.speeds[i];
  streakStep.x = style.vx * speed * delta;
  streakStep.y = style.vy * speed * delta;
  streakStep.z = style.vz * speed * delta;
  advanceStreakAnchor(streaks.anchors, i * 3, streakStep);
  writeStreakVertices(streaks, i, style, speed);

  const vertexColors = streaks.geometry.attributes.color.array;
  streaks.colors.head.toArray(vertexColors, i * 6);
  streaks.colors.tail.toArray(vertexColors, i * 6 + 3);
}

function updateStreaks(streaks, config, frame) {
  const { material, lines, geometry, colors } = streaks;
  const targetOpacity = STREAK_STYLES[config.streaks]?.opacity ?? 0.0;
  material.opacity += (targetOpacity - material.opacity) * frame.fadeRate;
  lines.visible = material.opacity > OPACITY_VISIBLE;
  if (!lines.visible) return;

  const style = config.streaks === 'dust' ? STREAK_STYLES.dust : STREAK_STYLES.rain;
  colors.head.set(style.head);
  colors.tail.set(style.tail);
  for (let i = 0; i < STREAK_COUNT; i++) writeStreakSegment(streaks, i, style, frame.delta);
  geometry.attributes.position.needsUpdate = true;
  geometry.attributes.color.needsUpdate = true;
}

export function createAtmosphericParticles() {
  const group = new THREE.Group();
  const motes = createMotes();
  const streaks = createStreaks();
  group.add(motes.points, streaks.lines);

  function update(delta, elapsed, config) {
    const fadeRate = Math.min(1.0, delta * FADE_PER_SECOND);
    const frame = { delta, elapsed, fadeRate };
    updateMotes(motes, config, frame);
    updateStreaks(streaks, config, frame);
  }

  return { group, update };
}
