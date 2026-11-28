import * as THREE from 'three';
import { failLoad } from './loader.js';

export let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch {
  failLoad('WebGL graphics acceleration is unavailable in this browser.');
  throw new Error('WebGL unavailable');
}

renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

export const scene = new THREE.Scene();
scene.background = new THREE.Color(0xffffff);
scene.fog = new THREE.FogExp2(0xffffff, 0.004);

const DEFAULT_CAM_POS = new THREE.Vector3(0, 1.60, 6.20);
const DEFAULT_TARGET = new THREE.Vector3(0, 1.24, 0);

export function getResponsiveFov(aspect) {
  return aspect < 1 ? Math.min(54, 38 / Math.pow(Math.max(aspect, 0.42), 0.44)) : 38;
}

export const camera = new THREE.PerspectiveCamera(
  getResponsiveFov(window.innerWidth / window.innerHeight),
  window.innerWidth / window.innerHeight,
  0.1,
  50
);
camera.position.copy(DEFAULT_CAM_POS);

camera.lookAt(DEFAULT_TARGET);

// The view is fixed: touch and wheel gestures must pass through so the page keeps scrolling.
renderer.domElement.style.touchAction = 'pan-y';

// Procedural Studio Environment for Natural Foliage Sheen & Wet Speculars
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0xf4f7f5);
  envScene.add(new THREE.HemisphereLight(0xffffff, 0xd4ddd6, 2.2));
  const softbox = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
  );
  softbox.position.set(2, 5, 3);
  softbox.lookAt(0, 0, 0);
  envScene.add(softbox);
  scene.environment = pmrem.fromScene(envScene).texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();
}

export const sunLight = new THREE.DirectionalLight(0xfffaed, 2.3);
sunLight.position.set(3.5, 6.2, 3.2);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 0.5;
sunLight.shadow.camera.far = 18;
sunLight.shadow.camera.top = 2.8;
sunLight.shadow.camera.bottom = -1.6;
sunLight.shadow.camera.left = -2.4;
sunLight.shadow.camera.right = 2.4;
sunLight.shadow.bias = -0.0001;
sunLight.shadow.radius = 3;
scene.add(sunLight);

export const hemiLight = new THREE.HemisphereLight(0xffffff, 0xe2e8e0, 1.3);
scene.add(hemiLight);

export const rimLight = new THREE.DirectionalLight(0xe8f4ea, 0.85);
rimLight.position.set(-3.4, 3.2, -2.6);
scene.add(rimLight);

export const shadowPlaneMat = new THREE.ShadowMaterial({ opacity: 0.14 });
const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), shadowPlaneMat);
shadowPlane.rotation.x = -Math.PI / 2;
shadowPlane.position.y = 0.001;
shadowPlane.receiveShadow = true;
scene.add(shadowPlane);

export const clock = new THREE.Clock();

window.addEventListener('resize', () => {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  camera.fov = getResponsiveFov(aspect);
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
