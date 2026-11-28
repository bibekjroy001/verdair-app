import * as THREE from 'three';
import { state } from './state.js';
import { plantObj } from './world.js';

const _stemEuler = new THREE.Euler();
const _stemBendQuat = new THREE.Quaternion();
const _dipQuat = new THREE.Quaternion();
const _localXAxis = new THREE.Vector3(1, 0, 0);

function releaseQueuedImpulses(st, t) {
  for (let q = st.queuedImpulses.length - 1; q >= 0; q--) {
    const imp = st.queuedImpulses[q];
    if (t < imp.triggerAt) continue;
    st.leafSpringVel += imp.leafVel;
    st.stemSpringVel += imp.stemVel;
    st.twistSpringVel += imp.twistVel;
    st.queuedImpulses.splice(q, 1);
  }
}

function integrateSprings(st, steps, dt) {
  for (let s = 0; s < steps; s++) {
    st.stemSpringVel += (-56.0 * st.stemSpringPos - 5.6 * st.stemSpringVel) * dt;
    st.stemSpringPos += st.stemSpringVel * dt;

    st.leafSpringVel += (-88.0 * st.leafSpringPos - 6.4 * st.leafSpringVel) * dt;
    st.leafSpringPos += st.leafSpringVel * dt;

    st.twistSpringVel += (-72.0 * st.twistSpringPos - 6.0 * st.twistSpringVel) * dt;
    st.twistSpringPos += st.twistSpringVel * dt;
  }
}

function patterRain(st, delta) {
  if (state.rainPatter > 0.1 && Math.random() < 0.038 * state.rainPatter) {
    st.rainImpulse = Math.max(st.rainImpulse, 0.065 + Math.random() * 0.045);
  }
  st.rainImpulse *= Math.exp(-delta * 7.2);
}

/** Directional wind with radial bend (windward compression, leeward streaming). Returns the bend for the leaf. */
function swayStem(st, idx, t, baseFreq) {
  const gust = Math.sin(t * 2.6 + st.phase) * 0.45 + Math.sin(t * 5.7 + idx * 1.4) * 0.25;
  const primarySway = Math.sin(t * baseFreq + st.phase) * state.windAmp * st.ampScale;
  const gustWave = state.gustBias * (0.72 + 0.38 * gust);
  const radialBend = gustWave * (0.45 + 0.35 * st.cosA);

  const rotZ = primarySway - gustWave * 0.85;
  const rotY = Math.cos(t * baseFreq * 0.72 + st.phase) * (state.windAmp * 0.5) + st.sinA * gustWave * 0.28;
  const rotX = Math.sin(t * baseFreq * 0.65 + st.phase) * (state.windAmp * 0.25);

  _stemEuler.set(rotX, rotY, rotZ);
  st.stemGroup.quaternion.setFromEuler(_stemEuler);
  if (Math.abs(st.stemSpringPos) > 0.0002) {
    _stemBendQuat.setFromAxisAngle(st.radialAxis, -st.stemSpringPos * 0.085);
    st.stemGroup.quaternion.premultiply(_stemBendQuat);
  }

  const anchorDip = -st.rainImpulse * 0.32 - st.stemSpringPos * 0.18 - radialBend * 0.28;
  _dipQuat.setFromAxisAngle(_localXAxis, anchorDip);
  st.leafAnchor.quaternion.copy(st.baseAnchorQuat).multiply(_dipQuat);
  return radialBend;
}

function flutterLeaf(st, idx, t, radialBend) {
  const crossWind = 1.0 + Math.abs(st.sinA) * 0.45;
  const flutter =
    Math.sin(t * state.flutterFreq + st.phase * 1.3) * state.flutterAmp * crossWind +
    Math.cos(t * state.flutterFreq * 1.85 + idx) * (state.flutterAmp * 0.4);
  const torsion = Math.sin(t * (state.flutterFreq * 1.45) + idx * 2.1) * state.torsionAmp * crossWind;

  st.leafMesh.rotation.x = flutter - st.rainImpulse + st.leafSpringPos - radialBend * 0.35;
  st.leafMesh.rotation.y = torsion + st.twistSpringPos;
  st.leafMesh.rotation.z = Math.cos(t * state.flutterFreq * 0.8 + st.phase) * (state.flutterAmp * 0.55);
}

export function stepStems(delta, t) {
  const baseFreq = (Math.PI * 2) / Math.max(1.2, state.windPeriod);
  const steps = delta > 0.024 ? 2 : 1;
  const dt = delta / steps;

  plantObj.stems.forEach((st, idx) => {
    releaseQueuedImpulses(st, t);
    integrateSprings(st, steps, dt);
    patterRain(st, delta);
    flutterLeaf(st, idx, t, swayStem(st, idx, t, baseFreq));
  });
}
