export const freshRain = {
  id: 'fresh-rain',
  scene: {
    bg: '#f2f7fc', fog: '#e3eef9', fogDensity: 0.024,
    vignette: 'radial-gradient(circle at 50% 48%, rgba(242,248,255,0) 44%, rgba(14,116,144,0.075) 100%)',
    exposure: 1.14, shadowOpacity: 0.09, contactShadow: 0.26,
    keyColor: '#dbeeff', keyIntensity: 2.02, keyPos: [2.8, 6.4, 3.6],
    hemiSky: '#e8f3ff', hemiGround: '#92b3a3', hemiIntensity: 1.30,
    rimColor: '#a6dcff', rimIntensity: 1.15,
  },
  plant: {
    tint: '#84e694', chlorosis: 0.0, soot: 0.0, dust: 0.0, frost: 0.0, heatBleach: 0.0, wet: 1.0,
    roughness: 0.10, clearcoat: 1.0, clearcoatRoughness: 0.05, sheen: 0.34, sheenColor: '#bdf4ff',
    stemColor: '#27592a', stemRoughness: 0.24,
    droop: -0.08, curl: 0.0, stalkDroop: -0.08, potWet: 1.0, potDust: 0.0,
  },
  wind: {
    period: 3.1, amp: 0.024, gustBias: 0.012, flutterFreq: 2.8, flutterAmp: 0.032,
    torsionAmp: 0.026, rainPatter: 1.0,
  },
  particles: {
    color: '#a8d4f0', size: 0.0, opacity: 0.0, vx: 0.0, vy: 0.0, streaks: 'rain',
  },
};
