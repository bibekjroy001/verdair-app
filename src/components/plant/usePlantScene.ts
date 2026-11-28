/**
 * Three.js Botanical Scene Hook
 * Orchestrates photorealistic WebGL lighting, Ficus Elastica leaf phyllotaxis,
 * multi-harmonic natural wind physics, interactive tap/click wave ripple,
 * and biological turgor responses. Zero particle artifacts.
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
    if (!gl) return false;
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
  const weatherOverrideRef = useRef(weatherOverride);
  const voiceStateRef = useRef({ isListening, isSpeaking });

  useEffect(() => {
    bioRef.current = bio;
    weatherOverrideRef.current = weatherOverride;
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
    const activeTextures: THREE.CanvasTexture[] = [];
    let ro: ResizeObserver | null = null;

    const onContextLost = (e: Event) => {
      e.preventDefault();
      onError?.(new Error('WebGL context lost'));
    };
    canvas.addEventListener('webglcontextlost', onContextLost);

    let targetRotY = 0;
    let targetRotX = 0;
    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const normX = (e.clientX - rect.left) / rect.width;
      const normY = (e.clientY - rect.top) / rect.height;
      targetRotY = (normX - 0.5) * 0.65;
      targetRotX = (normY - 0.5) * 0.28;
    };
    canvas.addEventListener('pointermove', onPointerMove);

    let clickImpulseTime = -10;
    const onClick = () => {
      clickImpulseTime = performance.now() * 0.001;
    };
    canvas.addEventListener('pointerdown', onClick);

    try {
      const initialW = canvas.clientWidth || 360;
      const initialH = canvas.clientHeight || 360;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(initialW, initialH, false);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(40, initialW / initialH, 0.1, 50);
      camera.position.set(0, 2.7, 5.7);
      camera.lookAt(0, 1.85, 0);

      // Studio Botanical Lighting
      // 1. Warm primary sun keylight
      const keyLight = new THREE.DirectionalLight(0xfffaed, 2.4);
      keyLight.position.set(3.8, 6.2, 4.2);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0001;
      scene.add(keyLight);

      // 2. Sky ambient fill (soft bounce)
      scene.add(new THREE.HemisphereLight(0xf0fdf4, 0x2b1d12, 1.05));

      // 3. Rim backlight for translucent leaf edges
      const rimLight = new THREE.DirectionalLight(0xa7f3d0, 0.95);
      rimLight.position.set(-4.2, 3.8, -2.8);
      scene.add(rimLight);

      // 4. Soft frontal fill
      const frontFill = new THREE.DirectionalLight(0xffffff, 0.45);
      frontFill.position.set(0, 2.0, 4.0);
      scene.add(frontFill);

      const plantGroup = new THREE.Group();
      scene.add(plantGroup);
      plantGroup.add(createPlanterPot());

      // Central woody trunk from pot rim upward — this is what stems branch from
      const trunkPoints = [
        new THREE.Vector3(0, 2.0, 0),
        new THREE.Vector3(0.04, 2.5, 0.02),
        new THREE.Vector3(-0.03, 2.9, -0.01),
        new THREE.Vector3(0, 3.1, 0),
      ];
      plantGroup.add(createStemTube(trunkPoints, 0.09));

      // Environment map for realistic PBR reflections on waxy cuticle
      const pmremGen = new THREE.PMREMGenerator(renderer);
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color(0xc8e8e0);
      // Simple gradient sky using two hemisphere fills
      envScene.add(new THREE.HemisphereLight(0x88ddcc, 0x224433, 2.5));
      const envMap = pmremGen.fromScene(envScene).texture;
      scene.environment = envMap;
      pmremGen.dispose();

      const leafNodes: LeafNode[] = [];

      LEAF_CONFIGS.forEach((cfg, idx) => {
        const nodeGroup = new THREE.Group();
        nodeGroup.position.set(0, cfg.height, 0);
        nodeGroup.rotation.y = (cfg.azimuthDeg * Math.PI) / 180;

        const leafResult = createFicusLeaf(cfg.length, cfg.halfWidth, bioRef.current);
        if (leafResult.material.map) activeTextures.push(leafResult.material.map as THREE.CanvasTexture);

        // Petiole: curves from central trunk position (0,0,0 in node space) outward
        // We offset stem origin to trunk center to fix the floating issue
        const stemPoints = [
          new THREE.Vector3(0, 0, 0),                              // trunk node attach
          new THREE.Vector3(0.18, 0.08, 0.18),                     // mid-curve
          new THREE.Vector3(0.42, -0.04, 0.0),                     // petiole tip
        ];
        const stemMesh = createStemTube(stemPoints, 0.046);
        nodeGroup.add(stemMesh);

        const leafMesh = leafResult.mesh;
        // Position leaf at petiole tip, pitched to natural droop angle
        leafMesh.position.set(0.42, -0.04, 0.0);
        leafMesh.rotation.x = ((cfg.pitchDeg - bioRef.current.leafAngleDeg) * Math.PI) / 180;
        leafMesh.rotation.z = (cfg.rollDeg * Math.PI) / 180;
        nodeGroup.add(leafMesh);
        plantGroup.add(nodeGroup);

        leafNodes.push({
          group: nodeGroup,
          stem: stemMesh,
          leafMesh,
          leafMaterial: leafResult.material,
          baseLeafAngle: cfg.pitchDeg,
          phaseOffset: cfg.phase,
          torsionPhase: idx * 0.6,
        });
      });

      const clock = new THREE.Clock();

      const renderLoop = () => {
        animId = requestAnimationFrame(renderLoop);
        try {
          const elapsed = clock.getElapsedTime();

          // Smooth pointer rotation dampening
          plantGroup.rotation.y += (targetRotY - plantGroup.rotation.y) * 0.06;
          plantGroup.rotation.x += (targetRotX - plantGroup.rotation.x) * 0.06;

          const currentBio = bioRef.current;
          const activeWeather = weatherOverrideRef.current || currentBio.weatherMode;
          const swayFreq = (2 * Math.PI) / Math.max(3.0, currentBio.swayDurationSec);

          // Atmospheric lighting modulation by weather
          if (activeWeather === 'snow') {
            keyLight.color.setHex(0xe0f2fe);
            frontFill.color.setHex(0xdbeafe);
          } else if (activeWeather === 'rain') {
            keyLight.color.setHex(0xdbeafe);
            frontFill.color.setHex(0xbfdbfe);
          } else if (activeWeather === 'smog') {
            keyLight.color.setHex(0xfef3c7);
            frontFill.color.setHex(0xfde68a);
          } else {
            keyLight.color.setHex(0xfffaed);
            frontFill.color.setHex(0xffffff);
          }

          // Acoustic Speech / Listening Pulse
          const { isListening: listening, isSpeaking: speaking } = voiceStateRef.current;
          const pulseScale = speaking
            ? 1.0 + Math.sin(elapsed * 10) * 0.022
            : listening
            ? 1.0 + Math.sin(elapsed * 5) * 0.012
            : 1.0;
          plantGroup.scale.set(pulseScale, pulseScale, pulseScale);

          // Multi-harmonic natural micro-wind physics
          const breeze1 = Math.sin(elapsed * 0.8) * 0.022;
          const breeze2 = Math.sin(elapsed * 1.7 + 0.5) * 0.014;
          const breeze3 = Math.sin(elapsed * 3.2 + 1.2) * 0.007;
          const compoundWind = breeze1 + breeze2 + breeze3;

          // Interactive click impulse wave (ripples through leaves)
          const timeSinceClick = elapsed - clickImpulseTime;
          const isClickWaving = timeSinceClick >= 0 && timeSinceClick < 3.2;

          leafNodes.forEach((node, idx) => {
            // Shiver vibration under freezing snow
            const shiver = activeWeather === 'snow' ? Math.sin(elapsed * 24 + idx) * 0.004 : 0;
            const naturalSway = compoundWind + Math.sin(elapsed * swayFreq + node.phaseOffset) * 0.022 + shiver;

            // Elastic ripple wave when clicked
            let waveOffset = 0;
            if (isClickWaving) {
              const localT = Math.max(0, timeSinceClick - idx * 0.045);
              waveOffset = Math.exp(-localT * 2.4) * Math.sin(localT * 10.0) * 0.16;
            }

            node.group.rotation.z = naturalSway + waveOffset;
            node.group.rotation.x = waveOffset * 0.55;

            // Physiological turgor angle adjustment
            const targetPitch = ((node.baseLeafAngle - currentBio.leafAngleDeg) * Math.PI) / 180;
            node.leafMesh.rotation.x += (targetPitch - node.leafMesh.rotation.x) * 0.05;
          });

          renderer.render(scene, camera);
        } catch (loopErr) {
          cancelAnimationFrame(animId);
          onError?.(loopErr instanceof Error ? loopErr : new Error(String(loopErr)));
        }
      };

      renderLoop();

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
      canvas.removeEventListener('pointerdown', onClick);
      ro?.disconnect();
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
