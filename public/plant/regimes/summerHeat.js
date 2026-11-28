export const summerHeat = {
  id: 'summer-heat',
  scene: {
    bg: '#fffdf2', fog: '#fcf2d9', fogDensity: 0.022,
    vignette: 'radial-gradient(circle at 50% 48%, rgba(255,250,224,0) 42%, rgba(202,138,4,0.095) 100%)',
    exposure: 1.22, shadowOpacity: 0.17, contactShadow: 0.25,
    keyColor: '#fff0be', keyIntensity: 3.15, keyPos: [1.8, 8.2, 2.4],
    hemiSky: '#fff8e0', hemiGround: '#dbcea6', hemiIntensity: 1.24,
    rimColor: '#ffe394', rimIntensity: 0.82,
  },
  plant: {
    tint: '#c0ca5c', chlorosis: 0.68, soot: 0.0, dust: 0.14, frost: 0.0, heatBleach: 0.86, wet: 0.0,
    roughness: 0.78, clearcoat: 0.0, clearcoatRoughness: 0.72, sheen: 0.04, sheenColor: '#d9e07e',
    stemColor: '#696e3c', stemRoughness: 0.76,
    droop: 0.54, curl: 0.94, stalkDroop: 0.42, potWet: 0.0, potDust: 0.16,
  },
  wind: {
    period: 5.2, amp: 0.011, gustBias: 0.002, flutterFreq: 3.2, flutterAmp: 0.013,
    torsionAmp: 0.009, rainPatter: 0,
  },
  particles: {
    color: '#ffffff', size: 0.0, opacity: 0.0, vx: 0.0, vy: 0.0, streaks: 'none',
  },
};
