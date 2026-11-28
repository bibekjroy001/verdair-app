export const heavyFog = {
  id: 'heavy-fog',
  scene: {
    bg: '#edf1f6', fog: '#dde4ed', fogDensity: 0.092,
    vignette: 'radial-gradient(circle at 50% 48%, rgba(226,232,240,0) 35%, rgba(71,85,105,0.13) 100%)',
    exposure: 1.05, shadowOpacity: 0.06, contactShadow: 0.22,
    keyColor: '#dbe4ef', keyIntensity: 1.18, keyPos: [2.2, 5.4, 4.2],
    hemiSky: '#e4ebf3', hemiGround: '#b2bcc8', hemiIntensity: 1.48,
    rimColor: '#c3d4e8', rimIntensity: 0.56,
  },
  plant: {
    tint: '#85935d', chlorosis: 0.58, soot: 0.22, dust: 0.0, frost: 0.0, heatBleach: 0.0, wet: 0.16,
    roughness: 0.64, clearcoat: 0.16, clearcoatRoughness: 0.38, sheen: 0.12, sheenColor: '#8d9968',
    stemColor: '#4c5f40', stemRoughness: 0.56,
    droop: 0.84, curl: 0.26, stalkDroop: 0.70, potWet: 0.22, potDust: 0.0,
  },
  wind: {
    period: 10.5, amp: 0.005, gustBias: 0.0, flutterFreq: 0.7, flutterAmp: 0.005,
    torsionAmp: 0.004, rainPatter: 0,
  },
  particles: {
    color: '#cbd5e1', size: 0.55, opacity: 0.24, vx: 0.06, vy: -0.01, streaks: 'none',
  },
};
