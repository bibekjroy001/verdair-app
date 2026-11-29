// Moves the stems every frame: wind sway, gusts, leaf flutter, springy taps and raindrop hits.
import * as THREE from 'three';
import { state } from './state.js';
import { plantObj } from './world.js';

// Damped springs that carry taps and raindrops: acceleration = -stiffness * position - damping * velocity
const STEM_SPRING = { stiffness: 56.0, damping: 5.6 };
const LEAF_SPRING = { stiffness: 88.0, damping: 6.4 };
const TWIST_SPRING = { stiffness: 72.0, damping: 6.0 };
const SPRING_DEADZONE = 0.0002; // below this the stem bend is invisible, so skip the quaternion work
const STEM_BEND_PER_SPRING = 0.085; // radians of stalk bend per unit of stem spring displacement
const SLOW_FRAME_SECONDS = 0.024; // slower frames integrate the springs in two sub-steps to stay stable
const MIN_WIND_PERIOD = 1.2; // seconds; guards the sway frequency against a zero or negative period

const RAIN_PATTER_MIN = 0.1;
const RAIN_HIT_CHANCE = 0.038; // per frame per stem, scaled by state.rainPatter
const RAIN_IMPULSE_MIN = 0.065;
const RAIN_IMPULSE_SPREAD = 0.045;
const RAIN_IMPULSE_DECAY = 7.2; // per second

const stemEuler = new THREE.Euler();
const stemBendQuaternion = new THREE.Quaternion();
const dipQuaternion = new THREE.Quaternion();
const LOCAL_X_AXIS = new THREE.Vector3(1, 0, 0);

// Taps on a neighbouring leaf arrive a moment later. This applies the ones whose time has come.
function releaseQueuedImpulses(stem, elapsed) {
  for (let i = stem.queuedImpulses.length - 1; i >= 0; i--) {
    const impulse = stem.queuedImpulses[i];
    if (elapsed < impulse.triggerAt) continue;
    stem.leafSpringVelocity += impulse.leafVelocity;
    stem.stemSpringVelocity += impulse.stemVelocity;
    stem.twistSpringVelocity += impulse.twistVelocity;
    stem.queuedImpulses.splice(i, 1);
  }
}

function springAcceleration(spring, position, velocity) {
  return -spring.stiffness * position - spring.damping * velocity;
}

function integrateSprings(stem, steps, stepSeconds) {
  for (let i = 0; i < steps; i++) {
    stem.stemSpringVelocity +=
      springAcceleration(STEM_SPRING, stem.stemSpringPosition, stem.stemSpringVelocity) * stepSeconds;
    stem.stemSpringPosition += stem.stemSpringVelocity * stepSeconds;

    stem.leafSpringVelocity +=
      springAcceleration(LEAF_SPRING, stem.leafSpringPosition, stem.leafSpringVelocity) * stepSeconds;
    stem.leafSpringPosition += stem.leafSpringVelocity * stepSeconds;

    stem.twistSpringVelocity +=
      springAcceleration(TWIST_SPRING, stem.twistSpringPosition, stem.twistSpringVelocity) * stepSeconds;
    stem.twistSpringPosition += stem.twistSpringVelocity * stepSeconds;
  }
}

// Random raindrop hits push the leaf down. The push fades quickly afterwards.
function patterRain(stem, delta) {
  if (state.rainPatter > RAIN_PATTER_MIN && Math.random() < RAIN_HIT_CHANCE * state.rainPatter) {
    stem.rainImpulse = Math.max(stem.rainImpulse, RAIN_IMPULSE_MIN + Math.random() * RAIN_IMPULSE_SPREAD);
  }
  stem.rainImpulse *= Math.exp(-delta * RAIN_IMPULSE_DECAY);
}

// Wind pushes the whole stem back and forth on three axes, and a tap bends it sideways.
function swayStemGroup(stem, elapsed, baseFrequency, gustWave) {
  const primarySway = Math.sin(elapsed * baseFrequency + stem.phase) * state.windAmp * stem.ampScale;
  const rotZ = primarySway - gustWave * 0.85;
  const rotY =
    Math.cos(elapsed * baseFrequency * 0.72 + stem.phase) * (state.windAmp * 0.5) + stem.sinAzimuth * gustWave * 0.28;
  const rotX = Math.sin(elapsed * baseFrequency * 0.65 + stem.phase) * (state.windAmp * 0.25);

  stemEuler.set(rotX, rotY, rotZ);
  stem.stemGroup.quaternion.setFromEuler(stemEuler);
  if (Math.abs(stem.stemSpringPosition) > SPRING_DEADZONE) {
    stemBendQuaternion.setFromAxisAngle(stem.radialAxis, -stem.stemSpringPosition * STEM_BEND_PER_SPRING);
    stem.stemGroup.quaternion.premultiply(stemBendQuaternion);
  }
}

// Rain, taps and wind nod the leaf downwards from its resting pose.
function dipLeafAnchor(stem, radialBend) {
  const anchorDip = -stem.rainImpulse * 0.32 - stem.stemSpringPosition * 0.18 - radialBend * 0.28;
  dipQuaternion.setFromAxisAngle(LOCAL_X_AXIS, anchorDip);
  stem.leafAnchor.quaternion.copy(stem.baseAnchorQuaternion).multiply(dipQuaternion);
}

/** Directional wind with radial bend (windward compression, leeward streaming). Returns the bend for the leaf. */
function swayStem(stem, stemIndex, elapsed, baseFrequency) {
  // A slow and a fast wave added together make gusts uneven from stem to stem.
  const gust = Math.sin(elapsed * 2.6 + stem.phase) * 0.45 + Math.sin(elapsed * 5.7 + stemIndex * 1.4) * 0.25;
  const gustWave = state.gustBias * (0.72 + 0.38 * gust);
  const radialBend = gustWave * (0.45 + 0.35 * stem.cosAzimuth);

  swayStemGroup(stem, elapsed, baseFrequency, gustWave);
  dipLeafAnchor(stem, radialBend);
  return radialBend;
}

// The leaf flutters fast on its own, on top of the stem sway. Leaves facing across the wind flutter more.
function flutterLeaf(stem, stemIndex, elapsed, radialBend) {
  const crossWind = 1.0 + Math.abs(stem.sinAzimuth) * 0.45;
  const flutter =
    Math.sin(elapsed * state.flutterFreq + stem.phase * 1.3) * state.flutterAmp * crossWind +
    Math.cos(elapsed * state.flutterFreq * 1.85 + stemIndex) * (state.flutterAmp * 0.4);
  const torsion = Math.sin(elapsed * (state.flutterFreq * 1.45) + stemIndex * 2.1) * state.torsionAmp * crossWind;

  stem.leafMesh.rotation.x = flutter - stem.rainImpulse + stem.leafSpringPosition - radialBend * 0.35;
  stem.leafMesh.rotation.y = torsion + stem.twistSpringPosition;
  stem.leafMesh.rotation.z = Math.cos(elapsed * state.flutterFreq * 0.8 + stem.phase) * (state.flutterAmp * 0.55);
}

export function stepStems(delta, elapsed) {
  const baseFrequency = (Math.PI * 2) / Math.max(MIN_WIND_PERIOD, state.windPeriod);
  const steps = delta > SLOW_FRAME_SECONDS ? 2 : 1;
  const stepSeconds = delta / steps;

  plantObj.stems.forEach((stem, stemIndex) => {
    releaseQueuedImpulses(stem, elapsed);
    integrateSprings(stem, steps, stepSeconds);
    patterRain(stem, delta);
    flutterLeaf(stem, stemIndex, elapsed, swayStem(stem, stemIndex, elapsed, baseFrequency));
  });
}
