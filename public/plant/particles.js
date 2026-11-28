import * as THREE from 'three';

const MOTE_COUNT = 200;
const STREAK_COUNT = 175;
const OPACITY_VISIBLE = 0.008;

const STREAK_STYLES = {
  rain: { opacity: 0.34, head: '#8ec4ea', tail: '#e6f3fc', vx: 0.85, vy: -8.6, vz: 0.12, lenScale: 0.038 },
  dust: { opacity: 0.32, head: '#cfa56e', tail: '#ebd6b8', vx: 9.2, vy: -0.42, vz: 0.65, lenScale: 0.046 },
};

function createSoftParticleTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// Soft haze / mist / ice-crystal motes (hidden cleanly in Clear Breeze, Summer Heat, Fresh Rain)
function createMotes() {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(MOTE_COUNT * 3);
  const seeds = new Float32Array(MOTE_COUNT);
  for (let i = 0; i < MOTE_COUNT; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 6.5;
    positions[i * 3 + 1] = Math.random() * 3.8 + 0.05;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 5.2;
    seeds[i] = Math.random() * 100;
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    map: createSoftParticleTexture(),
    color: 0xffffff,
    size: 0.25,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  return { points: new THREE.Points(geometry, material), geometry, material, seeds };
}

// Soft translucent streaks for Fresh Rain & Dust Storm (with subtle per-vertex fade)
function createStreaks() {
  const geometry = new THREE.BufferGeometry();
  const anchors = new Float32Array(STREAK_COUNT * 3);
  const speeds = new Float32Array(STREAK_COUNT);
  for (let i = 0; i < STREAK_COUNT; i++) {
    anchors[i * 3] = (Math.random() - 0.5) * 6.8;
    anchors[i * 3 + 1] = Math.random() * 4.4;
    anchors[i * 3 + 2] = (Math.random() - 0.5) * 4.8;
    speeds[i] = 0.72 + Math.random() * 0.55;
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STREAK_COUNT * 6), 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(STREAK_COUNT * 6), 3));
  const material = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false });
  return { lines: new THREE.LineSegments(geometry, material), geometry, material, anchors, speeds };
}

function driftMotes(motes, delta, elapsed, cfg) {
  const arr = motes.geometry.attributes.position.array;
  for (let i = 0; i < MOTE_COUNT; i++) {
    const ix = i * 3;
    const seed = motes.seeds[i];
    arr[ix] += (cfg.vx + Math.sin(elapsed * 0.7 + seed) * 0.09) * delta;
    arr[ix + 1] += (cfg.vy + Math.cos(elapsed * 0.9 + seed) * 0.05) * delta;
    arr[ix + 2] += Math.sin(elapsed * 0.5 + seed * 1.3) * 0.06 * delta;

    if (arr[ix] > 3.4) arr[ix] = -3.4;
    if (arr[ix] < -3.4) arr[ix] = 3.4;
    if (arr[ix + 1] > 3.9) arr[ix + 1] = 0.08;
    if (arr[ix + 1] < 0.02) arr[ix + 1] = 3.7;
  }
  motes.geometry.attributes.position.needsUpdate = true;
}

function updateMotes(motes, delta, elapsed, cfg, fadeRate, tmpColor) {
  const { material, points } = motes;
  tmpColor.set(cfg.color);
  material.color.lerp(tmpColor, fadeRate);
  material.size += (cfg.size - material.size) * fadeRate;
  material.opacity += (cfg.opacity - material.opacity) * fadeRate;
  points.visible = material.opacity > OPACITY_VISIBLE;
  if (points.visible) driftMotes(motes, delta, elapsed, cfg);
}

function writeStreakSegment(streaks, i, delta, style, colors) {
  const { anchors, speeds, geometry } = streaks;
  const { vx, vy, vz, lenScale } = style;
  const sp = speeds[i];
  const a = i * 3;
  anchors[a] += vx * sp * delta;
  anchors[a + 1] += vy * sp * delta;
  anchors[a + 2] += vz * sp * delta;

  if (anchors[a] > 3.6) anchors[a] = -3.6;
  if (anchors[a] < -3.6) anchors[a] = 3.6;
  if (anchors[a + 1] < 0.0) anchors[a + 1] = 4.3;
  if (anchors[a + 1] > 4.4) anchors[a + 1] = 0.1;

  const out = i * 6;
  const pos = geometry.attributes.position.array;
  pos[out] = anchors[a];
  pos[out + 1] = anchors[a + 1];
  pos[out + 2] = anchors[a + 2];
  pos[out + 3] = anchors[a] - vx * sp * lenScale;
  pos[out + 4] = anchors[a + 1] - vy * sp * lenScale;
  pos[out + 5] = anchors[a + 2] - vz * sp * lenScale;

  const col = geometry.attributes.color.array;
  colors.head.toArray(col, out);
  colors.tail.toArray(col, out + 3);
}

function updateStreaks(streaks, delta, cfg, fadeRate, colors) {
  const { material, lines, geometry } = streaks;
  const targetOpacity = STREAK_STYLES[cfg.streaks]?.opacity ?? 0.0;
  material.opacity += (targetOpacity - material.opacity) * fadeRate;
  lines.visible = material.opacity > OPACITY_VISIBLE;
  if (!lines.visible) return;

  const style = cfg.streaks === 'dust' ? STREAK_STYLES.dust : STREAK_STYLES.rain;
  colors.head.set(style.head);
  colors.tail.set(style.tail);
  for (let i = 0; i < STREAK_COUNT; i++) writeStreakSegment(streaks, i, delta, style, colors);
  geometry.attributes.position.needsUpdate = true;
  geometry.attributes.color.needsUpdate = true;
}

export function createAtmosphericParticles() {
  const group = new THREE.Group();
  const motes = createMotes();
  const streaks = createStreaks();
  group.add(motes.points, streaks.lines);

  const tmpColor = new THREE.Color();
  const colors = { head: new THREE.Color(), tail: new THREE.Color() };

  function update(delta, elapsed, cfg) {
    const fadeRate = Math.min(1.0, delta * 7.5);
    updateMotes(motes, delta, elapsed, cfg, fadeRate, tmpColor);
    updateStreaks(streaks, delta, cfg, fadeRate, colors);
  }

  return { group, update };
}