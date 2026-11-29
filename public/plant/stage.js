// The 3D stage: renderer, scene, camera, lights, floor shadow and clock. Other modules import these shared objects.
import * as THREE from 'three';
import { failLoad } from './loader.js';

const MAX_PIXEL_RATIO = 2; // sharper than this costs a lot of speed and is hard to see
const SHADOW_MAP_SIZE = 2048;
const LOW_POWER_SHADOW_MAP_SIZE = 512;
const ENVIRONMENT_INTENSITY = 0.55;
const START_BACKGROUND_COLOR = 0xffffff; // the first weather scene replaces this before anything is shown
const START_FOG_DENSITY = 0.004;

const CAMERA_POSITION = new THREE.Vector3(0, 1.6, 6.2);
const CAMERA_TARGET = new THREE.Vector3(0, 1.24, 0);
const BASE_FOV = 38; // degrees on landscape screens
const MAX_PORTRAIT_FOV = 54;
const MIN_PORTRAIT_ASPECT = 0.42; // narrower screens stop widening the view
const PORTRAIT_FOV_CURVE = 0.44; // how quickly the view widens as the screen gets narrower

const FLOOR_LIFT = 0.001; // just above the floor to avoid z-fighting
const FLOOR_SIZE = 14;

/** True when the browser draws in software (no GPU), where anti-aliasing, big shadows and 60 fps would freeze the page. */
function isSoftwareRenderer() {
  const gl = document.createElement('canvas').getContext('webgl');
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  const name = gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return /swiftshader|llvmpipe|software/i.test(name);
}

export const LOW_POWER = isSoftwareRenderer();

function createRenderer() {
  let webglRenderer;
  try {
    webglRenderer = new THREE.WebGLRenderer({
      antialias: !LOW_POWER,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    failLoad('WebGL graphics acceleration is unavailable in this browser.');
    throw new Error('WebGL unavailable');
  }
  webglRenderer.setSize(window.innerWidth, window.innerHeight);
  webglRenderer.setPixelRatio(LOW_POWER ? 1 : Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
  webglRenderer.shadowMap.enabled = true;
  webglRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
  webglRenderer.toneMapping = THREE.ACESFilmicToneMapping;
  webglRenderer.toneMappingExposure = 1.15;
  webglRenderer.outputColorSpace = THREE.SRGBColorSpace;
  // The view is fixed: touch and wheel gestures must pass through so the page keeps scrolling.
  webglRenderer.domElement.style.touchAction = 'pan-y';
  document.body.appendChild(webglRenderer.domElement);
  return webglRenderer;
}

export const renderer = createRenderer();

export const scene = new THREE.Scene();
scene.background = new THREE.Color(START_BACKGROUND_COLOR);
scene.fog = new THREE.FogExp2(START_BACKGROUND_COLOR, START_FOG_DENSITY);

/** Portrait screens widen the field of view so the whole plant still fits. */
function getResponsiveFov(aspect) {
  if (aspect < 1) {
    return Math.min(MAX_PORTRAIT_FOV, BASE_FOV / Math.pow(Math.max(aspect, MIN_PORTRAIT_ASPECT), PORTRAIT_FOV_CURVE));
  }
  return BASE_FOV;
}

export const camera = new THREE.PerspectiveCamera(
  getResponsiveFov(window.innerWidth / window.innerHeight),
  window.innerWidth / window.innerHeight,
  0.1,
  50,
);
camera.position.copy(CAMERA_POSITION);
camera.lookAt(CAMERA_TARGET);

/** Procedural studio environment: gives foliage its natural sheen and wet speculars. */
function createStudioEnvironment() {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0xf4f7f5);
  envScene.add(new THREE.HemisphereLight(0xffffff, 0xd4ddd6, 2.2));
  const softbox = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }),
  );
  softbox.position.set(2, 5, 3);
  softbox.lookAt(0, 0, 0);
  envScene.add(softbox);
  const texture = pmremGenerator.fromScene(envScene).texture;
  pmremGenerator.dispose();
  return texture;
}

scene.environment = createStudioEnvironment();
scene.environmentIntensity = ENVIRONMENT_INTENSITY;

// The main light: a sun that casts the plant's shadow. The shadow camera box only needs to cover the plant.
function createSunLight() {
  const light = new THREE.DirectionalLight(0xfffaed, 2.3);
  light.position.set(3.5, 6.2, 3.2);
  light.castShadow = true;
  const shadowSize = LOW_POWER ? LOW_POWER_SHADOW_MAP_SIZE : SHADOW_MAP_SIZE;
  light.shadow.mapSize.set(shadowSize, shadowSize);
  light.shadow.camera.near = 0.5;
  light.shadow.camera.far = 18;
  light.shadow.camera.top = 2.8;
  light.shadow.camera.bottom = -1.6;
  light.shadow.camera.left = -2.4;
  light.shadow.camera.right = 2.4;
  light.shadow.bias = -0.0001;
  light.shadow.radius = 3;
  return light;
}

export const sunLight = createSunLight();
scene.add(sunLight);

export const hemiLight = new THREE.HemisphereLight(0xffffff, 0xe2e8e0, 1.3);
scene.add(hemiLight);

export const rimLight = new THREE.DirectionalLight(0xe8f4ea, 0.85);
rimLight.position.set(-3.4, 3.2, -2.6);
scene.add(rimLight);

// An invisible floor that only shows the shadows falling on it.
export const shadowPlaneMat = new THREE.ShadowMaterial({ opacity: 0.14 });
const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_SIZE, FLOOR_SIZE), shadowPlaneMat);
shadowPlane.rotation.x = -Math.PI / 2;
shadowPlane.position.y = FLOOR_LIFT;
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
