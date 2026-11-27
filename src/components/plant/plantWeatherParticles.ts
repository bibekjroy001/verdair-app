/**
 * Atmospheric Weather & Aerosol Particle Engine
 * Simulates Snow (settling white flakes), Rain (droplets), and Smog (particulate toxic haze).
 */

import * as THREE from 'three';
import type { WeatherEffectMode } from '../../utils/plantPhysics';

export interface WeatherParticleSystem {
  points: THREE.Points;
  material: THREE.PointsMaterial;
  positions: Float32Array;
  velocities: Float32Array;
  update: (delta: number, mode: WeatherEffectMode) => void;
  dispose: () => void;
}

const PARTICLE_COUNT = 300;

export function createWeatherParticles(): WeatherParticleSystem {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(PARTICLE_COUNT * 3);
  const velocities = new Float32Array(PARTICLE_COUNT * 3);

  // Initialize random particle cloud around plant space
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const idx = i * 3;
    positions[idx] = (Math.random() - 0.5) * 5.0; // X
    positions[idx + 1] = Math.random() * 5.0; // Y (height)
    positions[idx + 2] = (Math.random() - 0.5) * 5.0; // Z

    velocities[idx] = (Math.random() - 0.5) * 0.2;
    velocities[idx + 1] = -0.5 - Math.random() * 0.5;
    velocities[idx + 2] = (Math.random() - 0.5) * 0.2;
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const material = new THREE.PointsMaterial({
    size: 0.08,
    transparent: true,
    opacity: 0.0,
    color: 0xffffff,
    blending: THREE.NormalBlending,
    depthWrite: false,
  });

  const points = new THREE.Points(geometry, material);

  let activeTime = 0;

  const update = (delta: number, mode: WeatherEffectMode) => {
    activeTime += delta;
    const pos = geometry.attributes.position as THREE.BufferAttribute;
    const posArr = pos.array as Float32Array;

    if (mode === 'clear') {
      material.opacity = Math.max(0, material.opacity - delta * 2.0);
      return;
    }

    if (mode === 'snow') {
      material.color.setHex(0xffffff);
      material.size = 0.07;
      material.opacity = Math.min(0.85, material.opacity + delta * 1.5);

      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const idx = i * 3;
        posArr[idx + 1] -= delta * 0.9; // Slow descent
        posArr[idx] += Math.sin(activeTime * 1.5 + i) * 0.005; // Gentle horizontal drift
        posArr[idx + 2] += Math.cos(activeTime * 1.2 + i) * 0.005;

        // Reset if settled below pot base
        if (posArr[idx + 1] < 0) {
          posArr[idx + 1] = 4.8;
          posArr[idx] = (Math.random() - 0.5) * 4.5;
          posArr[idx + 2] = (Math.random() - 0.5) * 4.5;
        }
      }
    } else if (mode === 'rain') {
      material.color.setHex(0x93c5fd);
      material.size = 0.05;
      material.opacity = Math.min(0.75, material.opacity + delta * 2.0);

      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const idx = i * 3;
        posArr[idx + 1] -= delta * 5.5; // Fast downward streak
        posArr[idx] += delta * 0.2; // Slight wind slant

        if (posArr[idx + 1] < 0) {
          posArr[idx + 1] = 4.8;
          posArr[idx] = (Math.random() - 0.5) * 4.5;
          posArr[idx + 2] = (Math.random() - 0.5) * 4.5;
        }
      }
    } else if (mode === 'smog') {
      material.color.setHex(0xa89f88); // Hazy aerosol soot hue
      material.size = 0.12;
      material.opacity = Math.min(0.65, material.opacity + delta * 1.2);

      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const idx = i * 3;
        // Turbulent brownian wandering around foliage
        posArr[idx] += Math.sin(activeTime * 0.7 + i * 2.1) * 0.006;
        posArr[idx + 1] += Math.cos(activeTime * 0.9 + i * 1.7) * 0.005;
        posArr[idx + 2] += Math.sin(activeTime * 0.5 + i * 3.3) * 0.006;

        // Keep confined within plant atmospheric envelope
        if (posArr[idx + 1] < 0.8) posArr[idx + 1] = 3.6;
        if (posArr[idx + 1] > 4.2) posArr[idx + 1] = 1.0;
      }
    }

    pos.needsUpdate = true;
  };

  const dispose = () => {
    geometry.dispose();
    material.dispose();
  };

  return { points, material, positions, velocities, update, dispose };
}
