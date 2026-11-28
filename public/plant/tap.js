import * as THREE from 'three';
import { camera, clock, renderer } from './stage.js';
import { plantObj } from './world.js';

const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
const _hitTip = new THREE.Vector3();
const _otherTip = new THREE.Vector3();
const _leafZWorld = new THREE.Vector3();
const _leafXWorld = new THREE.Vector3();
const _anchorQuatWorld = new THREE.Quaternion();

let pointerDownXY = { x: 0, y: 0 };
let isDragging = false;

const RIPPLE_RADIUS = 1.45;
const TAP_MAX_DRAG_SQ = 36;

function pickLeafHits(clientX, clientY) {
  pointerNDC.set(
    (clientX / window.innerWidth) * 2 - 1,
    -(clientY / window.innerHeight) * 2 + 1
  );
  raycaster.setFromCamera(pointerNDC, camera);
  return raycaster.intersectObjects(plantObj.leafMeshes, false);
}

// Direct impulse on the tapped leaf and stem (downward & away from tap)
function kickTappedStem(hitStem) {
  hitStem.leafAnchor.getWorldQuaternion(_anchorQuatWorld);
  _leafZWorld.set(0, 0, 1).applyQuaternion(_anchorQuatWorld);
  _leafXWorld.set(1, 0, 0).applyQuaternion(_anchorQuatWorld);

  const rayDir = raycaster.ray.direction;
  const normalPush = rayDir.dot(_leafZWorld);
  const sideBias = rayDir.dot(_leafXWorld);

  const leafKick = (normalPush - 0.55) * 0.95;
  hitStem.leafSpringVel += leafKick;
  hitStem.stemSpringVel += 0.65;
  hitStem.twistSpringVel += (sideBias >= 0 ? 1 : -1) * 0.85;
  return leafKick;
}

// Ripple outward to neighboring stems based on 3D proximity
function rippleToNeighbours(hitStem, leafKick) {
  const now = clock.getElapsedTime();
  hitStem.leafAnchor.getWorldPosition(_hitTip);
  for (const other of plantObj.stems) {
    if (other.idx === hitStem.idx) continue;
    other.leafAnchor.getWorldPosition(_otherTip);
    const dist = _hitTip.distanceTo(_otherTip);
    if (dist > RIPPLE_RADIUS) continue;

    const falloff = Math.pow(1.0 - dist / RIPPLE_RADIUS, 1.45);
    other.queuedImpulses.push({
      triggerAt: now + dist * 0.085,
      leafVel: leafKick * falloff * 0.58,
      stemVel: 0.48 * falloff,
      twistVel: (other.idx % 2 === 0 ? 1 : -1) * 0.35 * falloff,
    });
  }
}

function triggerLeafTap(clientX, clientY) {
  const hits = pickLeafHits(clientX, clientY);
  if (!hits.length) return;

  const hitStem = plantObj.stems[hits[0].object.userData.stemIdx];
  if (!hitStem) return;
  rippleToNeighbours(hitStem, kickTappedStem(hitStem));
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  pointerDownXY = { x: e.clientX, y: e.clientY };
  isDragging = true;
});

renderer.domElement.addEventListener('pointermove', (e) => {
  if (isDragging || e.pointerType === 'touch') return;
  renderer.domElement.classList.toggle('is-leaf-hover', pickLeafHits(e.clientX, e.clientY).length > 0);
});

renderer.domElement.addEventListener('pointerup', (e) => {
  isDragging = false;
  const dx = e.clientX - pointerDownXY.x;
  const dy = e.clientY - pointerDownXY.y;
  if (dx * dx + dy * dy < TAP_MAX_DRAG_SQ) {
    triggerLeafTap(e.clientX, e.clientY);
  }
});