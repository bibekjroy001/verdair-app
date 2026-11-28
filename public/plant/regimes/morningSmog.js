export const morningSmog = {
  id: 'morning-smog',
  scene: {
    bg: '#fcf7ef', fog: '#f5ead8', fogDensity: 0.044,
    vignette: 'radial-gradient(circle at 50% 48%, rgba(255,244,224,0) 42%, rgba(194,120,45,0.085) 100%)',
    exposure: 1.12, shadowOpacity: 0.13, contactShadow: 0.24,
    keyColor: '#ffbd70', keyIntensity: 2.15, keyPos: [5.8, 2.8, 3.0],
    hemiSky: '#fff1d9', hemiGround: '#cfc1a8', hemiIntensity: 1.0,
    rimColor: '#ffd49e', rimIntensity: 0.68,
  },
  plant: {
    tint: '#9fb068', chlorosis: 0.22, soot: 0.26, dust: 0.0, frost: 0.0, heatBleach: 0.0, wet: 0.0,
    roughness: 0.58, clearcoat: 0.05, clearcoatRoughness: 0.45, sheen: 0.15, sheenColor: '#a3b36d',
    stemColor: '#486a3a', stemRoughness: 0.58,
    droop: 0.54, curl: 0.18, stalkDroop: 0.44, potWet: 0.0, potDust: 0.05,
  },
  wind: {
    period: 8.4, amp: 0.008, gustBias: 0.0, flutterFreq: 0.9, flutterAmp: 0.008,
    torsionAmp: 0.006, rainPatter: 0,
  },
  particles: {
    color: '#dec39d', size: 0.42, opacity: 0.16, vx: 0.10, vy: 0.015, streaks: 'none',
  },
};
