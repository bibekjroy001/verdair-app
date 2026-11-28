export const smokyHaze = {
  id: 'smoky-haze',
  scene: {
    bg: '#faf2e5', fog: '#ecd9be', fogDensity: 0.070,
    vignette: 'radial-gradient(circle at 50% 48%, rgba(250,235,212,0) 38%, rgba(154,88,36,0.13) 100%)',
    exposure: 1.10, shadowOpacity: 0.11, contactShadow: 0.24,
    keyColor: '#ffb162', keyIntensity: 1.98, keyPos: [4.6, 4.2, 2.6],
    hemiSky: '#f7e1c4', hemiGround: '#a89075', hemiIntensity: 1.12,
    rimColor: '#ebaf72', rimIntensity: 0.68,
  },
  plant: {
    tint: '#c7bf74', chlorosis: 0.36, soot: 0.54, dust: 0.18, frost: 0.0, heatBleach: 0.06, wet: 0.0,
    roughness: 0.72, clearcoat: 0.02, clearcoatRoughness: 0.58, sheen: 0.14, sheenColor: '#aba07c',
    stemColor: '#5e5e3d', stemRoughness: 0.70,
    droop: 0.58, curl: 0.74, stalkDroop: 0.46, potWet: 0.0, potDust: 0.24,
  },
  wind: {
    period: 6.8, amp: 0.012, gustBias: 0.004, flutterFreq: 1.1, flutterAmp: 0.010,
    torsionAmp: 0.008, rainPatter: 0,
  },
  particles: {
    color: '#c99b6b', size: 0.44, opacity: 0.18, vx: 0.22, vy: 0.025, streaks: 'none',
  },
};
