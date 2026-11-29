// Lets visitors tap a leaf: the leaf and its stem bounce, and the movement spreads to nearby stems.
import * as THREE from 'three';
import { camera, clock, renderer } from './stage.js';
import { plantObj } from './world.js';

const RIPPLE_RADIUS = 1.45; // world units; stems further than this from the tapped leaf do not react
const RIPPLE_FALLOFF_POWER = 1.45;
const RIPPLE_DELAY_PER_UNIT = 0.085; // seconds of travel time per world unit of distance
const RIPPLE_LEAF_SHARE = 0.58; // fraction of the tapped leaf's kick that reaches a neighbour
const RIPPLE_STEM_KICK = 0.48;
const RIPPLE_TWIST_KICK = 0.35;
const TAP_MAX_DRAG_SQUARED = 36; // squared pixels; a longer press-and-move is a scroll, not a tap

const GLANCING_RAY = 0.55; // ray/leaf-normal dot at which a tap neither pushes nor lifts the leaf
const LEAF_KICK_GAIN = 0.95;
const STEM_KICK = 0.65;
const TWIST_KICK = 0.85;

const raycaster = new THREE.Raycaster();
const pointerOnScreen = new THREE.Vector2(); // -1..1 on both axes, as the raycaster expects
const hitTip = new THREE.Vector3();
const otherTip = new THREE.Vector3();
const leafNormalWorld = new THREE.Vector3();
const leafSideWorld = new THREE.Vector3();
const anchorQuaternionWorld = new THREE.Quaternion();

let pointerDownAt = { x: 0, y: 0 };
let isPointerDown = false;

function pickLeafHits(clientX, clientY) {
  pointerOnScreen.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointerOnScreen, camera);
  return raycaster.intersectObjects(plantObj.leafMeshes, false);
}

/** Direct impulse on the tapped leaf and stem (downward and away from the tap). Returns the leaf kick. */
function kickTappedStem(hitStem) {
  hitStem.leafAnchor.getWorldQuaternion(anchorQuaternionWorld);
  leafNormalWorld.set(0, 0, 1).applyQuaternion(anchorQuaternionWorld);
  leafSideWorld.set(1, 0, 0).applyQuaternion(anchorQuaternionWorld);

  const rayDirection = raycaster.ray.direction;
  const normalPush = rayDirection.dot(leafNormalWorld);
  const sideBias = rayDirection.dot(leafSideWorld);

  const leafKick = (normalPush - GLANCING_RAY) * LEAF_KICK_GAIN;
  hitStem.leafSpringVelocity += leafKick;
  hitStem.stemSpringVelocity += STEM_KICK;
  hitStem.twistSpringVelocity += (sideBias >= 0 ? 1 : -1) * TWIST_KICK;
  return leafKick;
}

/** Ripples outward to neighbouring stems, delayed and weakened by their 3D distance. */
function rippleToNeighbours(hitStem, leafKick) {
  const now = clock.getElapsedTime();
  hitStem.leafAnchor.getWorldPosition(hitTip);
  for (const other of plantObj.stems) {
    if (other.index === hitStem.index) continue;
    other.leafAnchor.getWorldPosition(otherTip);
    const distance = hitTip.distanceTo(otherTip);
    if (distance > RIPPLE_RADIUS) continue;

    const falloff = Math.pow(1.0 - distance / RIPPLE_RADIUS, RIPPLE_FALLOFF_POWER);
    other.queuedImpulses.push({
      triggerAt: now + distance * RIPPLE_DELAY_PER_UNIT,
      leafVelocity: leafKick * falloff * RIPPLE_LEAF_SHARE,
      stemVelocity: RIPPLE_STEM_KICK * falloff,
      twistVelocity: (other.index % 2 === 0 ? 1 : -1) * RIPPLE_TWIST_KICK * falloff,
    });
  }
}

function triggerLeafTap(clientX, clientY) {
  const hits = pickLeafHits(clientX, clientY);
  if (!hits.length) return;

  const hitStem = plantObj.stems[hits[0].object.userData.stemIndex];
  if (!hitStem) return;
  rippleToNeighbours(hitStem, kickTappedStem(hitStem));
}

renderer.domElement.addEventListener('pointerdown', (event) => {
  pointerDownAt = { x: event.clientX, y: event.clientY };
  isPointerDown = true;
});

// Shows a pointer cursor over leaves. Touch screens have no hover, so they are skipped.
renderer.domElement.addEventListener('pointermove', (event) => {
  if (isPointerDown || event.pointerType === 'touch') return;
  renderer.domElement.classList.toggle('is-leaf-hover', pickLeafHits(event.clientX, event.clientY).length > 0);
});

// A press that barely moved counts as a tap. A longer drag is the visitor scrolling the page.
renderer.domElement.addEventListener('pointerup', (event) => {
  isPointerDown = false;
  const dragX = event.clientX - pointerDownAt.x;
  const dragY = event.clientY - pointerDownAt.y;
  if (dragX * dragX + dragY * dragY < TAP_MAX_DRAG_SQUARED) triggerLeafTap(event.clientX, event.clientY);
});
