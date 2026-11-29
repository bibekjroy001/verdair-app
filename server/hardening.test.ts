import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sendJson } from './platform/http.ts';
import { fakeResponse } from './testHelpers.ts';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

describe('hardening', () => {
  it('tells rate-limited callers when to come back', async () => {
    const { res, reply } = fakeResponse();
    sendJson(res, 429, { error: 'slow down' });
    expect((await reply).headers['retry-after']).toBe('60');
  });

  it('uses the caller-supplied wait for hourly limits', async () => {
    const { res, reply } = fakeResponse();
    sendJson(res, 429, {}, { retryAfterSeconds: 3600 });
    expect((await reply).headers['retry-after']).toBe('3600');
  });

  it('never sets Retry-After on other statuses and never caches errors', async () => {
    const { res, reply } = fakeResponse();
    sendJson(res, 400, {});
    const { headers } = await reply;
    expect(headers['retry-after']).toBeUndefined();
    expect(headers['cache-control']).toBe('no-store');
  });

  it('forces HTTPS and isolates resources', () => {
    const config = JSON.parse(read('vercel.json')).headers[0].headers as { key: string; value: string }[];
    expect(config.find((header) => header.key === 'Content-Security-Policy')?.value).toContain(
      'upgrade-insecure-requests',
    );
    expect(config.find((header) => header.key === 'Cross-Origin-Resource-Policy')?.value).toBe('same-origin');
  });

  it('publishes a security contact and an unexpired date', () => {
    const txt = read('public/.well-known/security.txt');
    expect(txt).toMatch(/^Contact: https:/m);
    const expires = Date.parse(txt.match(/^Expires: (.+)$/m)?.[1] ?? '');
    expect(expires).toBeGreaterThan(Date.now());
  });
});
