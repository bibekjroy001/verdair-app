/**
 * Three.js Botanical Scene Hook
 * Orchestrates WebGL camera, soft lighting, botanical leaf phyllotaxis,
 * smooth pointer dampening, wind sway, acoustic voice reactivity, and particles.
 */

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  createPlanterPot,
  createFicusLeaf,
  createStemTube,
  LEAF_CONFIGS,
  type LeafNode,
} from './plantGeometry';
import { createWeatherParticles, type WeatherParticleSystem } from './plantWeatherParticles';
import type { PlantBioStatus, WeatherEffectMode } from '../../utils/plantPhysics';

interface SceneOptions {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  bio: PlantBioStatus;
  weatherOverride?: WeatherEffectMode;
  isListening: boolean;
  isSpeaking: boolean;
  onError?: (error: Error) => void;
}

export function checkWebGLSupport(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl')) as WebGLRenderingContext | null;
    if (!gl || typeof gl.getShaderPrecisionFormat !== 'function') return false;

    const vHigh = gl.getShaderPrecisionFormat(gl.VERTEX_SHADER, gl.HIGH_FLOAT);
    const fHigh = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    const vMed = gl.getShaderPrecisionFormat(gl.VERTEX_SHADER, gl.MEDIUM_FLOAT);
    const fMed = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.MEDIUM_FLOAT);

    if (!vHigh || !fHigh || !vMed || !fMed) return false;
    if (typeof vHigh.precision !== 'number' || typeof fHigh.precision !== 'number') return false;
    if (vHigh.precision <= 0 || fHigh.precision <= 0) return false;

    return true;
  } catch {
    return false;
  }
}

export function usePlantScene({
  canvasRef,
  bio,
  weatherOverride,
  isListening,
  isSpeaking,
  onError,
}: SceneOptions): void {
  const bioRef = useRef(bio);
  const weatherRef = useRef(weatherOverride ?? bio.weatherMode);
  const voiceStateRef = useRef({ isListening, isSpeaking });

  useEffect(() => {
    bioRef.current = bio;
    weatherRef.current = weatherOverride ?? bio.weatherMode;
    voiceStateRef.current = { isListening, isSpeaking };
  }, [bio, weatherOverride, isListening, isSpeaking]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (!checkWebGLSupport()) {
      onError?.(new Error('WebGL unsupported in current browser environment'));
      return;
    }

    let renderer: THREE.WebGLRenderer;
    const origError = console.error;
    try {
      console.error = (...args: unknown[]) => {
        const str = args.map(String).join(' ');
        if (str.includes('WebGLRenderer') || str.includes('precision')) return;
        origError.apply(console, args);
      };

      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        precision: 'mediump',
        powerPreference: 'high-performance',
      });
    } catch (err) {
      onError?.(err instanceof Error ? err : new Error(String(err)));
      return;
    } finally {
      console.error = origError;
    }

    let animId = 0;
    let particles: WeatherParticleSystem | null = null;
    const activeTextures: THREE.CanvasTexture[] = [];
    let ro: ResizeObserver | null = null;

    const onContextLost = (e: Event) => {
      e.preventDefault();
      onError?.(new Error('WebGL context lost'));
    };
    canvas.addEventListener('webglcontextlost', onContextLost);

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const normX = (e.clientX - rect.left) / rect.width;
      const normY = (e.clientY - rect.top) / rect.height;
      targetRotY = (normX - 0.5) * 0.75;
      targetRotX = (normY - 0.5) * 0.35;
    };
    let targetRotY = 0;
    let targetRotX = 0;

    try {
      const initialW = canvas.clientWidth || 360;
      const initialH = canvas.clientHeight || 360;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(initialW, initialH, false);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, initialW / initialH, 0.1, 50);
      camera.position.set(0, 2.7, 5.8);
      camera.lookAt(0, 1.8, 0);

      const sunLight = new THREE.DirectionalLight(0xfffbeb, 2.2);
      sunLight.position.set(3.5, 6.0, 4.0);
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      scene.add(sunLight);
      scene.add(new THREE.HemisphereLight(0xf0fdf4, 0x3f2e1e, 0.95));

      const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.85);
      rimLight.position.set(-4.0, 3.5, -2.5);
      scene.add(rimLight);

      const plantGroup = new THREE.Group();
      scene.add(plantGroup);
      plantGroup.add(createPlanterPot());

      const leafNodes: LeafNode[] = [];

      LEAF_CONFIGS.forEach((cfg) => {
        const nodeGroup = new THREE.Group();
        nodeGroup.position.set(0, cfg.height, 0);
        nodeGroup.rotation.y = (cfg.azimuthDeg * Math.PI) / 180;

        const leafResult = createFicusLeaf(cfg.length, cfg.halfWidth, bioRef.current);
        if (leafResult.material.map) activeTextures.push(leafResult.material.map as THREE.CanvasTexture);

        const rad = (cfg.azimuthDeg * Math.PI) / 180;
        const stemPoints = [
          new THREE.Vector3(0, 1.95 - cfg.height, 0),
          new THREE.Vector3(Math.cos(rad) * 0.22, 0.05, Math.sin(rad) * 0.22),
          new THREE.Vector3(0, 0, 0),
        ];
        const stemMesh = createStemTube(stemPoints, 0.048);
        nodeGroup.add(stemMesh);

        const leafMesh = leafResult.mesh;
        leafMesh.rotation.x = ((cfg.pitchDeg - bioRef.current.leafAngleDeg) * Math.PI) / 180;
        nodeGroup.add(leafMesh);
        plantGroup.add(nodeGroup);
        leafNodes.push({
          group: nodeGroup,
          stem: stemMesh,
          leafMesh,
          leafMaterial: leafResult.material,
          baseLeafAngle: cfg.pitchDeg,
          phaseOffset: cfg.phase,
        });
      });

      // Weather Particle System
      particles = createWeatherParticles();
      scene.add(particles.points);

      canvas.addEventListener('pointermove', onPointerMove);

      const clock = new THREE.Clock();

      const renderLoop = () => {
        animId = requestAnimationFrame(renderLoop);
        try {
          const delta = Math.min(clock.getDelta(), 0.1);
          const elapsed = clock.getElapsedTime();

          // Smooth pointer rotation dampening
          plantGroup.rotation.y += (targetRotY - plantGroup.rotation.y) * 0.06;
          plantGroup.rotation.x += (targetRotX - plantGroup.rotation.x) * 0.06;

          const currentBio = bioRef.current;
          const swayFreq = (2 * Math.PI) / Math.max(2.5, currentBio.swayDurationSec);

          // Acoustic Speech / Listening Pulse
          const { isListening: listening, isSpeaking: speaking } = voiceStateRef.current;
          const pulseScale = speaking
            ? 1.0 + Math.sin(elapsed * 10) * 0.025
            : listening
            ? 1.0 + Math.sin(elapsed * 5) * 0.015
            : 1.0;
          plantGroup.scale.set(pulseScale, pulseScale, pulseScale);

          // Sway & Leaf Droop
          leafNodes.forEach((node) => {
            const sway = Math.sin(elapsed * swayFreq + node.phaseOffset) * 0.035;
            node.group.rotation.z = sway;
            const targetPitch = ((node.baseLeafAngle - currentBio.leafAngleDeg) * Math.PI) / 180;
            node.leafMesh.rotation.x += (targetPitch - node.leafMesh.rotation.x) * 0.05;
          });

          // Update Weather Particles
          particles?.update(delta, weatherRef.current);
          renderer.render(scene, camera);
        } catch (loopErr) {
          cancelAnimationFrame(animId);
          onError?.(loopErr instanceof Error ? loopErr : new Error(String(loopErr)));
        }
      };

      renderLoop();

      // Responsive Canvas Resize Observer
      ro = new ResizeObserver(() => {
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h, false);
        }
      });
      ro.observe(canvas);
    } catch (setupErr) {
      onError?.(setupErr instanceof Error ? setupErr : new Error(String(setupErr)));
      return;
    }

    return () => {
      cancelAnimationFrame(animId);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('pointermove', onPointerMove);
      ro?.disconnect();
      particles?.dispose();
      activeTextures.forEach((t) => t.dispose());
      try {
        renderer.dispose();
        renderer.forceContextLoss();
      } catch {
        // no-op
      }
    };
  }, [canvasRef]);
}
