import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { REGIME } from '../shared/plant/plantRegime.ts';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const files = (dir: string) =>
  readdirSync(new URL(`../${dir}`, import.meta.url)).filter((file) => file.endsWith('.js'));

const orderedIds = (): string[] =>
  [...read('public/plant/regimes/index.js').matchAll(/^  (\w+),$/gm)].map(
    ([, name]) => read(`public/plant/regimes/${name}.js`).match(/id: '([^']+)'/)?.[1] ?? '',
  );

describe('plant scenes', () => {
  it('keeps the scene order the app relies on', () => {
    const wanted: [number, string][] = [
      [REGIME.SMOG, 'morning-smog'],
      [REGIME.CLEAR, 'clear-breeze'],
      [REGIME.FOG, 'heavy-fog'],
      [REGIME.HAZE, 'smoky-haze'],
      [REGIME.DUST, 'dust-storm'],
      [REGIME.RAIN, 'fresh-rain'],
      [REGIME.FROST, 'freezing-frost'],
      [REGIME.HEAT, 'summer-heat'],
    ];
    const ids = orderedIds();
    expect(ids).toHaveLength(wanted.length);
    for (const [index, id] of wanted) expect(ids[index], `scene ${index}`).toBe(id);
  });

  it('only ever shows the weather the page is told about', () => {
    const html = read('public/weather-plant-lab.html');
    expect(html).not.toMatch(/<(button|nav|select|input)\b/);
    for (const file of files('public/plant')) {
      expect(read(`public/plant/${file}`), file).not.toMatch(/keydown|autoCycle|OrbitControls/);
    }
  });

  it('sends a visitor who opens the plant page directly back to the app', () => {
    expect(read('public/plant/guard.js')).toContain("window.location.replace('/')");
    expect(read('public/weather-plant-lab.html')).toContain('./plant/guard.js');
  });

  it('only accepts weather from its own parent page', () => {
    const messages = read('public/plant/messages.js');
    expect(messages).toContain('event.origin !== window.location.origin');
    expect(messages).toContain('event.source !== window.parent');
  });
});
