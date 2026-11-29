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
});
