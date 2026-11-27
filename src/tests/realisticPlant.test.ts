import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  computePlantBioStatus,
  resolveWeatherMode,
} from '../utils/plantPhysics';
import {
  createPlanterPot,
  buildCurvedLeafGeometry,
  createStemTube,
} from '../components/plant/plantGeometry';
import { createWeatherParticles } from '../components/plant/plantWeatherParticles';

describe('RealisticPlant Bio-Sentinel Physics', () => {
  it('returns thriving state under clean air conditions', () => {
    const status = computePlantBioStatus(35, 18, 22, false);
    expect(status.stage).toBe('thriving');
    expect(status.leafAngleDeg).toBe(0);
    expect(status.turgorScore).toBeGreaterThanOrEqual(90);
    expect(status.sootDustOpacity).toBe(0);
    expect(status.marginBrowning).toBe(false);
    expect(status.tipCurlFactor).toBe(0.0);
  });

  it('triggers mild stress stomatal defense at moderate levels', () => {
    const status = computePlantBioStatus(75, 45, 24, false);
    expect(status.stage).toBe('mild_stress');
    expect(status.leafAngleDeg).toBe(-8);
    expect(status.turgorScore).toBe(82);
    expect(status.marginBrowning).toBe(false);
  });

  it('triggers stomatal clogging when AQI is poor', () => {
    const status = computePlantBioStatus(145, 85, 20, false);
    expect(status.stage).toBe('stomata_clogged');
    expect(status.leafAngleDeg).toBe(-22);
    expect(status.marginBrowning).toBe(true);
    expect(status.turgorScore).toBe(58);
    expect(status.tipCurlFactor).toBe(0.45);
  });

  it('triggers severe wilting when nocturnal morning inversion trap is active', () => {
    const status = computePlantBioStatus(240, 160, 12, true);
    expect(status.stage).toBe('severe_smog');
    expect(status.leafAngleDeg).toBe(-38);
    expect(status.sootDustOpacity).toBe(0.65);
    expect(status.label).toContain('Wilting');
    expect(status.weatherMode).toBe('smog');
  });

  it('drops into emergency cellular desiccation when AQI exceeds 300', () => {
    const status = computePlantBioStatus(385, 260, 15, false);
    expect(status.stage).toBe('hazardous');
    expect(status.leafAngleDeg).toBe(-52);
    expect(status.turgorScore).toBe(12);
    expect(status.sootDustOpacity).toBeGreaterThan(0.8);
    expect(status.tipCurlFactor).toBe(1.0);
  });
});

describe('Atmospheric Weather Mode Resolver', () => {
  it('resolves snow for sub-zero and freezing temperatures', () => {
    expect(resolveWeatherMode(0, 60, 40, 20, false)).toBe('snow');
    expect(resolveWeatherMode(-5, 40, 30, 10, false)).toBe('snow');
  });

  it('resolves rain for high ambient relative humidity', () => {
    expect(resolveWeatherMode(18, 92, 45, 25, false)).toBe('rain');
  });

  it('resolves smog for high particulates or morning inversion traps', () => {
    expect(resolveWeatherMode(20, 50, 220, 140, false)).toBe('smog');
    expect(resolveWeatherMode(15, 60, 60, 30, true)).toBe('smog');
  });

  it('resolves clear air under benign conditions', () => {
    expect(resolveWeatherMode(22, 55, 35, 15, false)).toBe('clear');
  });
});

describe('3D Botanical Procedural Geometry & Particle Systems', () => {
  it('builds realistic curved leaf geometry with valid normals and uvs', () => {
    const geo = buildCurvedLeafGeometry(1.5, 0.5, 0.3);
    expect(geo.getAttribute('position')).toBeDefined();
    expect(geo.getAttribute('uv')).toBeDefined();
    expect(geo.getAttribute('normal')).toBeDefined();
    expect(geo.getIndex()).toBeDefined();

    const positions = geo.getAttribute('position');
    expect(positions.count).toBeGreaterThan(50);
  });

  it('constructs minimalist ceramic pot hierarchy with soil', () => {
    const pot = createPlanterPot();
    expect(pot.children.length).toBeGreaterThanOrEqual(4); // body, rim, tray, soil
  });

  it('builds organic stem tube mesh', () => {
    const points = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.2, 0.4, 0),
      new THREE.Vector3(0.4, 0.8, 0),
    ];
    const stem = createStemTube(points);
    expect(stem).toBeInstanceOf(THREE.Mesh);
    expect(stem.geometry).toBeInstanceOf(THREE.TubeGeometry);
  });

  it('creates and animates weather particle systems across modes', () => {
    const particles = createWeatherParticles();
    expect(particles.points).toBeInstanceOf(THREE.Points);

    // Verify updates across weather states without throwing
    particles.update(0.016, 'snow');
    particles.update(0.016, 'rain');
    particles.update(0.016, 'smog');
    particles.update(0.016, 'clear');

    particles.dispose();
  });
});
