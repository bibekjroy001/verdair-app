import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const config = JSON.parse(read('vercel.json')) as { headers: { headers: { key: string; value: string }[] }[] };
const header = (key: string) => config.headers[0].headers.find((entry) => entry.key === key)?.value ?? '';

describe('security headers', () => {
  it('pins the only inline script (the import map) by hash', () => {
    const importMap =
      read('public/weather-plant-lab.html').match(/<script type="importmap">([\s\S]*?)<\/script>/)?.[1] ?? '';
    const hash = `sha256-${createHash('sha256').update(importMap).digest('base64')}`;
    expect(header('Content-Security-Policy')).toContain(`'${hash}'`);
  });

  it('allows no inline or eval scripts and no plugins', () => {
    const csp = header('Content-Security-Policy');
    const scriptSrc = csp.match(/script-src [^;]*/)?.[0] ?? '';
    expect(scriptSrc).not.toMatch(/unsafe-inline|unsafe-eval/);
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'self'");
  });

  it('sends the standard hardening headers', () => {
    for (const key of [
      'Strict-Transport-Security',
      'X-Content-Type-Options',
      'X-Frame-Options',
      'Referrer-Policy',
      'Permissions-Policy',
      'Cross-Origin-Opener-Policy',
    ]) {
      expect(header(key), key).not.toBe('');
    }
  });

  it('keeps the lab page free of inline scripts and styles', () => {
    const html = read('public/weather-plant-lab.html');
    expect(html).not.toMatch(/<style|\sstyle=|\sonclick=/);
    expect(html.match(/<script(?![^>]*\ssrc=)[^>]*>/g)).toEqual(['<script type="importmap">']);
  });

  it('allows no inline styles and starts from a closed default', () => {
    const csp = header('Content-Security-Policy');
    expect(csp).toContain("default-src 'none'");
    expect(csp.match(/style-src [^;]*/)?.[0]).toBe("style-src 'self'");
  });

  it('isolates cross-origin resources and sets no wildcard CORS', () => {
    expect(header('Cross-Origin-Embedder-Policy')).toBe('require-corp');
    expect(header('Access-Control-Allow-Origin')).toBe('https://verdair.bibek.co.in');
    expect(header('Strict-Transport-Security')).toMatch(/includeSubDomains; preload$/);
  });

  it('returns real 404s and a real sitemap instead of an app-shell catch-all', () => {
    expect(JSON.parse(read('vercel.json'))).not.toHaveProperty('rewrites');
    expect(read('public/404.html')).toContain('<h1>Page not found</h1>');
    expect(read('public/sitemap.xml')).toContain('<urlset');
    expect(read('public/robots.txt')).toContain('Sitemap: https://verdair.bibek.co.in/sitemap.xml');
  });

  it('gives the entry page a heading, canonical link and social previews', () => {
    const html = read('index.html');
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    for (const tag of ['rel="canonical"', 'property="og:image"', 'name="twitter:card"', 'application/ld+json']) {
      expect(html, tag).toContain(tag);
    }
  });

  it('sends the old vercel.app address to the custom domain', () => {
    const [redirect] = JSON.parse(read('vercel.json')).redirects;
    expect(redirect.has[0].value).toBe('verdair.vercel.app');
    expect(redirect.destination).toBe('https://verdair.bibek.co.in/$1');
  });

  it('lets the Turnstile challenge load, frame and connect', () => {
    const csp = header('Content-Security-Policy');
    for (const directive of ['script-src', 'frame-src', 'connect-src']) {
      expect(csp.match(new RegExp(`${directive} [^;]*`))?.[0], directive).toContain(
        'https://challenges.cloudflare.com',
      );
    }
  });

  it('caches fingerprinted build assets for a year', () => {
    const block = JSON.parse(read('vercel.json')).headers.find(
      (entry: { source: string }) => entry.source === '/assets/(.*)',
    );
    expect(block.headers).toContainEqual({ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' });
  });
});
