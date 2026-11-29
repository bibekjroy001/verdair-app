import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const homepage = (JSON.parse(read('package.json')) as { homepage: string }).homepage;
const { host } = new URL(homepage);

/** Files that spell out the site address. `docs/DEPLOYMENT.md` lists them and how to change it. */
const FILES = [
  'index.html',
  'public/sitemap.xml',
  'public/robots.txt',
  'public/.well-known/security.txt',
  'server/services/geo.ts',
  'README.md',
];

describe('site address', () => {
  it.each(FILES)('%s uses the address from package.json', (path) => {
    expect(read(path)).toContain(host);
  });

  it('uses no other address in the entry page, sitemap and robots.txt', () => {
    for (const path of ['index.html', 'public/sitemap.xml', 'public/robots.txt']) {
      const hosts = (read(path).match(/https:\/\/(?!schema\.org|www\.sitemaps\.org)[a-z0-9.-]+/g) ?? []).map(
        (url) => new URL(url).host,
      );
      expect(new Set(hosts), path).toEqual(new Set([host]));
    }
  });

  it('allows cross-origin reads only from that address', () => {
    expect(read('vercel.json')).toContain(`"Access-Control-Allow-Origin",\n          "value": "${homepage}"`);
  });
});
