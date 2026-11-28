export const clearBreeze = {
  id: 'clear-breeze',
  scene: {
    bg: '#ffffff', fog: '#ffffff', fogDensity: 0.004,
    vignette: 'radial-gradient(circle at 50% 48%, rgba(255,255,255,0) 48%, rgba(16,185,129,0.035) 100%)',
    exposure: 1.15, shadowOpacity: 0.14, contactShadow: 0.25,
    keyColor: '#fffdf5', keyIntensity: 2.55, keyPos: [3.2, 6.8, 3.4],
    hemiSky: '#ffffff', hemiGround: '#dce8dd', hemiIntensity: 1.32,
    rimColor: '#cffae0', rimIntensity: 0.90,
  },
  plant: {
    tint: '#ffffff', chlorosis: 0.0, soot: 0.0, dust: 0.0, frost: 0.0, heatBleach: 0.0, wet: 0.06,
    roughness: 0.30, clearcoat: 0.32, clearcoatRoughness: 0.18, sheen: 0.50, sheenColor: '#9cf7b8',
    stemColor: '#3b7139', stemRoughness: 0.50,
    droop: -0.18, curl: 0.0, stalkDroop: -0.16, potWet: 0.0, potDust: 0.0,
  },
  wind: {
    period: 3.6, amp: 0.025, gustBias: 0.005, flutterFreq: 2.2, flutterAmp: 0.030,
    torsionAmp: 0.018, rainPatter: 0,
  },
  particles: {
    color: '#ffffff', size: 0.0, opacity: 0.0, vx: 0.0, vy: 0.0, streaks: 'none',
  },
};
