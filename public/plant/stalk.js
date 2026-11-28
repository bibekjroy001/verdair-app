import * as THREE from 'three';

export function createTaperedStalkGeometry(tubularSegs = 28, radialSegs = 10) {
  const vertCount = (tubularSegs + 1) * (radialSegs + 1);
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const indices = [];

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const b = (i + 1) * (radialSegs + 1) + j;
      const c = (i + 1) * (radialSegs + 1) + (j + 1);
      const d = i * (radialSegs + 1) + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setIndex(indices);
  geo.userData = { tubularSegs, radialSegs };
  return geo;
}

const _pTmp = new THREE.Vector3();
const _tTmp = new THREE.Vector3();
const _nVec = new THREE.Vector3();
const _bVec = new THREE.Vector3();
const _upRef = new THREE.Vector3(0, 0, 1);
const _altRef = new THREE.Vector3(1, 0, 0);
const _worldUp = new THREE.Vector3(0, 1, 0);
const _leafX = new THREE.Vector3();
const _leafY = new THREE.Vector3();
const _leafZ = new THREE.Vector3();
const _basisMat = new THREE.Matrix4();


function setStalkControlPoints({ cfg, baseOffset, curve }, droopOffset) {
  const cosA = Math.cos(cfg.azimuth);
  const sinA = Math.sin(cfg.azimuth);
  const pts = curve.points;
  pts[0].set(cosA * baseOffset, 0, sinA * baseOffset);
  pts[1].set(cosA * baseOffset * 1.45, cfg.height * 0.36, sinA * baseOffset * 1.45);
  const midReach = cfg.reach * (0.55 + droopOffset * 0.08);
  pts[2].set(cosA * midReach, cfg.height * (0.76 - droopOffset * 0.14), sinA * midReach);
  const tipReach = cfg.reach * (1.0 + droopOffset * 0.05);
  pts[3].set(cosA * tipReach, Math.max(0.28, cfg.height - cfg.droop * 0.28 - droopOffset * 0.36), sinA * tipReach);
}

// Parallel-transport frame: the first ring picks a reference axis, later rings reuse the previous normal
function updateRingFrame(ringIdx) {
  if (ringIdx > 0) {
    _nVec.addScaledVector(_tTmp, -_nVec.dot(_tTmp)).normalize();
  } else {
    const ref = Math.abs(_tTmp.z) < 0.9 ? _upRef : _altRef;
    _nVec.crossVectors(_tTmp, ref).normalize();
  }
  _bVec.crossVectors(_tTmp, _nVec).normalize();
}

function writeStalkVertices(stalkGeo, curve) {
  const { tubularSegs, radialSegs } = stalkGeo.userData;
  const posAttr = stalkGeo.attributes.position;
  const normAttr = stalkGeo.attributes.normal;

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPoint(t, _pTmp);
    curve.getTangent(t, _tTmp).normalize();
    updateRingFrame(i);
    const radius = 0.0105 * (1.0 - 0.50 * t);

    for (let j = 0; j <= radialSegs; j++) {
      const theta = (j / radialSegs) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const nx = cosT * _nVec.x + sinT * _bVec.x;
      const ny = cosT * _nVec.y + sinT * _bVec.y;
      const nz = cosT * _nVec.z + sinT * _bVec.z;
      const idx = i * (radialSegs + 1) + j;
      posAttr.setXYZ(idx, _pTmp.x + nx * radius, _pTmp.y + ny * radius, _pTmp.z + nz * radius);
      normAttr.setXYZ(idx, nx, ny, nz);
    }
  }
  posAttr.needsUpdate = true;
  normAttr.needsUpdate = true;
  stalkGeo.computeBoundingSphere();
}

function orientLeafAnchor({ curve, leafAnchor, twistOffset, pitchBias, baseAnchorQuat }, droopOffset) {
  leafAnchor.position.copy(curve.points[3]);
  curve.getTangent(1.0, _leafY).normalize();
  _leafX.crossVectors(_leafY, _worldUp);
  if (_leafX.lengthSq() < 1e-6) _leafX.set(1, 0, 0);
  else _leafX.normalize();
  _leafZ.crossVectors(_leafX, _leafY).normalize();
  _basisMat.makeBasis(_leafX, _leafY, _leafZ);
  leafAnchor.quaternion.setFromRotationMatrix(_basisMat);
  leafAnchor.rotateY(twistOffset);
  leafAnchor.rotateX(pitchBias - droopOffset * 0.42);
  baseAnchorQuat.copy(leafAnchor.quaternion);
}

export function updateStalkMesh(stemData, droopOffset) {
  setStalkControlPoints(stemData, droopOffset);
  writeStalkVertices(stemData.stalkGeo, stemData.curve);
  orientLeafAnchor(stemData, droopOffset);
}

export const stemMat = new THREE.MeshStandardMaterial({
  color: 0x3b7139,
  roughness: 0.50,
  metalness: 0.03,
});