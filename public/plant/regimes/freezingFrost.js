export const freezingFrost = {
  id: 'freezing-frost',
  scene: {
    bg: '#f0f6fc', fog: '#e3effa', fogDensity: 0.034,
    vignette: 'radial-gradient(circle at 50% 48%, rgba(240,248,255,0) 42%, rgba(2,132,199,0.085) 100%)',
    exposure: 1.12, shadowOpacity: 0.12, contactShadow: 0.24,
    keyColor: '#cde8ff', keyIntensity: 2.15, keyPos: [3.4, 5.8, 3.2],
    hemiSky: '#e0f2fe', hemiGround: '#b6cbe0', hemiIntensity: 1.24,
    rimColor: '#99d6ff', rimIntensity: 1.24,
  },
  plant: {
    tint: '#a7cbb8', chlorosis: 0.12, soot: 0.0, dust: 0.0, frost: 0.94, heatBleach: 0.0, wet: 0.0,
    roughness: 0.40, clearcoat: 0.42, clearcoatRoughness: 0.26, sheen: 0.42, sheenColor: '#e0f2fe',
    stemColor: '#486d60', stemRoughness: 0.44,
    droop: 0.16, curl: 0.14, stalkDroop: 0.06, potWet: 0.0, potDust: 0.0,
  },
  wind: {
    period: 9.2, amp: 0.0045, gustBias: 0.0, flutterFreq: 0.85, flutterAmp: 0.0035,
    torsionAmp: 0.003, rainPatter: 0,
  },
  particles: {
    color: '#e0f2fe', size: 0.036, opacity: 0.36, vx: 0.04, vy: -0.18, streaks: 'none',
  },
};
