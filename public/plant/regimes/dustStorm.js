export const dustStorm = {
  id: 'dust-storm',
  scene: {
    bg: '#faf3e7', fog: '#ecd7b4', fogDensity: 0.064,
    vignette: 'radial-gradient(circle at 50% 48%, rgba(250,240,220,0) 38%, rgba(180,120,52,0.12) 100%)',
    exposure: 1.14, shadowOpacity: 0.13, contactShadow: 0.23,
    keyColor: '#ffd79b', keyIntensity: 2.25, keyPos: [4.8, 5.1, 2.2],
    hemiSky: '#faebd2', hemiGround: '#c4a67e', hemiIntensity: 1.18,
    rimColor: '#f2c48a', rimIntensity: 0.78,
  },
  plant: {
    tint: '#aeb482', chlorosis: 0.20, soot: 0.04, dust: 0.88, frost: 0.0, heatBleach: 0.12, wet: 0.0,
    roughness: 0.92, clearcoat: 0.0, clearcoatRoughness: 0.85, sheen: 0.05, sheenColor: '#c9a66b',
    stemColor: '#6b6e49', stemRoughness: 0.88,
    droop: 0.46, curl: 0.52, stalkDroop: 0.34, potWet: 0.0, potDust: 0.92,
  },
  wind: {
    period: 1.55, amp: 0.058, gustBias: 0.072, flutterFreq: 7.0, flutterAmp: 0.072,
    torsionAmp: 0.14, rainPatter: 0,
  },
  particles: {
    color: '#d4aa75', size: 0.28, opacity: 0.14, vx: 2.2, vy: -0.04, streaks: 'dust',
  },
};
