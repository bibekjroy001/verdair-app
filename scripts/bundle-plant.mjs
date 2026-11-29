// Packs the plant page's 30 ES modules into one file so the page loads a few scripts instead of dozens.
// `three` stays external: the page's import map still loads it from the CDN with an integrity hash.
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'vite';

const PLANT_DIR = 'dist/plant';
const PAGE = 'dist/weather-plant-lab.html';
const KEEP = new Set(['app.js', 'guard.js']);

await build({
  configFile: false,
  logLevel: 'warn',
  publicDir: false,
  build: {
    target: 'esnext',
    outDir: PLANT_DIR,
    emptyOutDir: false,
    lib: { entry: 'public/plant/main.js', formats: ['es'], fileName: () => 'app.js' },
    minify: true,
    rollupOptions: { external: ['three'], output: { minify: true } },
  },
});

for (const name of readdirSync(PLANT_DIR)) {
  if (name.endsWith('.js') && !KEEP.has(name)) rmSync(`${PLANT_DIR}/${name}`);
}
rmSync(`${PLANT_DIR}/regimes`, { recursive: true, force: true });

const entryTag = '<script type="module" src="./plant/main.js"></script>';
const html = readFileSync(PAGE, 'utf8');
if (!html.includes(entryTag)) throw new Error('weather-plant-lab.html no longer loads ./plant/main.js');
const bundled = html
  .replace(/<link rel="modulepreload" href="\.\/plant\/[^"]+">\n/g, '')
  .replace(entryTag, '<script type="module" src="./plant/app.js"></script>')
  .replace('<link rel="stylesheet"', '<link rel="modulepreload" href="./plant/app.js">\n<link rel="stylesheet"');
writeFileSync(PAGE, bundled);
