// Stalk geometry: a thin tapered tube along a curve, plus the anchor that holds the leaf at the stalk tip.
import * as THREE from 'three';

const TUBULAR_SEGMENTS = 28;
const RADIAL_SEGMENTS = 10;
const BASE_RADIUS = 0.0105;
const TIP_RADIUS_LOSS = 0.5; // the stalk tapers to half its base radius at the tip

// Control-point shape of the stalk curve (world units, relative to the stem's own config)
const SHOULDER_REACH = 1.45; // times baseOffset
const SHOULDER_HEIGHT = 0.36; // fraction of config.height
const MID_REACH = 0.55;
const MID_REACH_PER_DROOP = 0.08;
const MID_HEIGHT = 0.76;
const MID_HEIGHT_PER_DROOP = 0.14;
const TIP_REACH_PER_DROOP = 0.05;
const TIP_MIN_HEIGHT = 0.28;
const TIP_HEIGHT_PER_LEAF_DROOP = 0.28;
const TIP_HEIGHT_PER_DROOP = 0.36;
const LEAF_PITCH_PER_DROOP = 0.42; // radians the leaf tilts for each unit of stalk droop
const MIN_SIDEWAYS_LENGTH_SQUARED = 1e-6; // below this the stalk tip points straight up
const STRAIGHT_TANGENT_Z = 0.9; // a tangent this close to the z axis cannot use it as a reference

export const stemMat = new THREE.MeshStandardMaterial({
  color: 0x3b7139,
  roughness: 0.5,
  metalness: 0.03,
});

// Scratch objects reused on every call, so rebuilding a stalk creates no garbage.
const ringCenter = new THREE.Vector3();
const ringTangent = new THREE.Vector3();
const ringNormal = new THREE.Vector3();
const ringBinormal = new THREE.Vector3();
const REF_AXIS_Z = new THREE.Vector3(0, 0, 1);
const REF_AXIS_X = new THREE.Vector3(1, 0, 0);
const WORLD_UP = new THREE.Vector3(0, 1, 0);
const anchorX = new THREE.Vector3();
const anchorY = new THREE.Vector3();
const anchorZ = new THREE.Vector3();
const anchorBasis = new THREE.Matrix4();

// Joins each ring of vertices to the next one with two triangles per square.
function buildStalkIndices(tubularSegments, radialSegments) {
  const indices = [];
  const ringStride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * ringStride + j;
      const b = (i + 1) * ringStride + j;
      const c = (i + 1) * ringStride + (j + 1);
      const d = i * ringStride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }
  return indices;
}

export function createTaperedStalkGeometry(tubularSegments = TUBULAR_SEGMENTS, radialSegments = RADIAL_SEGMENTS) {
  const vertexCount = (tubularSegments + 1) * (radialSegments + 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3));
  geometry.setIndex(buildStalkIndices(tubularSegments, radialSegments));
  geometry.userData = { tubularSegments, radialSegments };
  return geometry;
}

// The stalk rises from the soil, bulges out, then bends further out and down as `droopOffset` grows.
function setStalkControlPoints({ config, baseOffset, curve }, droopOffset) {
  const cosAzimuth = Math.cos(config.azimuth);
  const sinAzimuth = Math.sin(config.azimuth);
  const points = curve.points;
  points[0].set(cosAzimuth * baseOffset, 0, sinAzimuth * baseOffset);
  points[1].set(
    cosAzimuth * baseOffset * SHOULDER_REACH,
    config.height * SHOULDER_HEIGHT,
    sinAzimuth * baseOffset * SHOULDER_REACH,
  );
  const midReach = config.reach * (MID_REACH + droopOffset * MID_REACH_PER_DROOP);
  points[2].set(
    cosAzimuth * midReach,
    config.height * (MID_HEIGHT - droopOffset * MID_HEIGHT_PER_DROOP),
    sinAzimuth * midReach,
  );
  const tipReach = config.reach * (1.0 + droopOffset * TIP_REACH_PER_DROOP);
  const tipHeight = Math.max(
    TIP_MIN_HEIGHT,
    config.height - config.droop * TIP_HEIGHT_PER_LEAF_DROOP - droopOffset * TIP_HEIGHT_PER_DROOP,
  );
  points[3].set(cosAzimuth * tipReach, tipHeight, sinAzimuth * tipReach);
}

// Parallel-transport frame: the first ring picks a reference axis, later rings reuse the previous normal.
// This keeps the rings from twisting along the tube.
function updateRingFrame(ringIndex) {
  if (ringIndex > 0) {
    ringNormal.addScaledVector(ringTangent, -ringNormal.dot(ringTangent)).normalize();
  } else {
    const reference = Math.abs(ringTangent.z) < STRAIGHT_TANGENT_Z ? REF_AXIS_Z : REF_AXIS_X;
    ringNormal.crossVectors(ringTangent, reference).normalize();
  }
  ringBinormal.crossVectors(ringTangent, ringNormal).normalize();
}

// Places the vertices of one circular ring around the curve point.
function writeRingVertices({ position, normal }, ringIndex, radialSegments, radius) {
  for (let j = 0; j <= radialSegments; j++) {
    const theta = (j / radialSegments) * Math.PI * 2;
    const cosTheta = Math.cos(theta);
    const sinTheta = Math.sin(theta);
    const normalX = cosTheta * ringNormal.x + sinTheta * ringBinormal.x;
    const normalY = cosTheta * ringNormal.y + sinTheta * ringBinormal.y;
    const normalZ = cosTheta * ringNormal.z + sinTheta * ringBinormal.z;
    const vertex = ringIndex * (radialSegments + 1) + j;
    position.setXYZ(
      vertex,
      ringCenter.x + normalX * radius,
      ringCenter.y + normalY * radius,
      ringCenter.z + normalZ * radius,
    );
    normal.setXYZ(vertex, normalX, normalY, normalZ);
  }
}

function writeStalkVertices(stalkGeo, curve) {
  const { tubularSegments, radialSegments } = stalkGeo.userData;
  for (let i = 0; i <= tubularSegments; i++) {
    const fraction = i / tubularSegments;
    curve.getPoint(fraction, ringCenter);
    curve.getTangent(fraction, ringTangent).normalize();
    updateRingFrame(i);
    writeRingVertices(stalkGeo.attributes, i, radialSegments, BASE_RADIUS * (1.0 - TIP_RADIUS_LOSS * fraction));
  }
  stalkGeo.attributes.position.needsUpdate = true;
  stalkGeo.attributes.normal.needsUpdate = true;
  stalkGeo.computeBoundingSphere();
}

// The leaf sits on the stalk tip and points along the stalk. `baseAnchorQuaternion` remembers this resting pose.
function orientLeafAnchor({ curve, leafAnchor, twistOffset, pitchBias, baseAnchorQuaternion }, droopOffset) {
  leafAnchor.position.copy(curve.points[3]);
  curve.getTangent(1.0, anchorY).normalize();
  anchorX.crossVectors(anchorY, WORLD_UP);
  // A vertical tangent has no sideways axis; fall back to world X
  if (anchorX.lengthSq() < MIN_SIDEWAYS_LENGTH_SQUARED) anchorX.set(1, 0, 0);
  else anchorX.normalize();
  anchorZ.crossVectors(anchorX, anchorY).normalize();
  anchorBasis.makeBasis(anchorX, anchorY, anchorZ);
  leafAnchor.quaternion.setFromRotationMatrix(anchorBasis);
  leafAnchor.rotateY(twistOffset);
  leafAnchor.rotateX(pitchBias - droopOffset * LEAF_PITCH_PER_DROOP);
  baseAnchorQuaternion.copy(leafAnchor.quaternion);
}

export function updateStalkMesh(stemData, droopOffset) {
  setStalkControlPoints(stemData, droopOffset);
  writeStalkVertices(stemData.stalkGeo, stemData.curve);
  orientLeafAnchor(stemData, droopOffset);
}
