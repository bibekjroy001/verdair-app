import { Readable } from 'node:stream';
import type { IncomingMessage } from 'node:http';
import { describe, expect, it } from 'vitest';
import { clientIp, MAX_BODY_BYTES, PayloadTooLarge, readObject } from './platform/http.ts';
import { audioType, isBase64, validCoords } from './platform/validate.ts';
import { hashIp } from './platform/limits.ts';
import { memoryOverLimit } from './services/store.ts';

const fakeReq = (headers: Record<string, string>, remote = '10.0.0.1') =>
  ({ headers, socket: { remoteAddress: remote } }) as unknown as IncomingMessage;

describe('clientIp', () => {
  it('ignores a caller-supplied X-Forwarded-For', () => {
    expect(clientIp(fakeReq({ 'x-forwarded-for': '1.2.3.4' }))).toBe('10.0.0.1');
  });
  it('trusts the platform header', () => {
    expect(clientIp(fakeReq({ 'x-vercel-forwarded-for': '203.0.113.9' }))).toBe('203.0.113.9');
  });
  it('rejects values that are not IP addresses', () => {
    expect(clientIp(fakeReq({ 'x-vercel-forwarded-for': '../etc/passwd' }, ''))).toBe('');
  });
});

describe('readObject', () => {
  it('refuses a body over the cap', async () => {
    const big = Readable.from(['{"a":"', 'x'.repeat(MAX_BODY_BYTES), '"}']) as unknown as IncomingMessage;
    big.headers = {};
    await expect(readObject(big)).rejects.toBeInstanceOf(PayloadTooLarge);
  });
  it('refuses an oversized content-length before reading', async () => {
    const req = Readable.from([]) as unknown as IncomingMessage;
    req.headers = { 'content-length': String(MAX_BODY_BYTES + 1) };
    await expect(readObject(req)).rejects.toBeInstanceOf(PayloadTooLarge);
  });
  it('returns an empty object for arrays', async () => {
    const req = Readable.from(['[1,2]']) as unknown as IncomingMessage;
    req.headers = {};
    expect(await readObject(req)).toEqual({});
  });
});

describe('validators', () => {
  it('accepts real coordinates and rejects junk', () => {
    expect(validCoords(28.6, 77.2)).toBe(true);
    expect(validCoords(91, 0)).toBe(false);
    expect(validCoords(0, -181)).toBe(false);
    expect(validCoords(Infinity, 0)).toBe(false);
    expect(validCoords(NaN, 0)).toBe(false);
  });
  it('allows only audio types and base64', () => {
    expect(audioType('audio/webm;codecs=opus')).toBe('audio/webm');
    expect(audioType('text/html')).toBeNull();
    expect(isBase64('QUJD')).toBe(true);
    expect(isBase64('not base64!')).toBe(false);
  });
});

describe('limits', () => {
  it('hashes IPs consistently without exposing them', () => {
    expect(hashIp('1.2.3.4')).toBe(hashIp('1.2.3.4'));
    expect(hashIp('1.2.3.4')).not.toContain('1.2.3.4');
    expect(hashIp('1.2.3.4')).not.toBe(hashIp('1.2.3.5'));
  });
  it('in-memory limiter blocks after the limit', () => {
    const results = Array.from({ length: 4 }, () => memoryOverLimit('test:key', 3, 60));
    expect(results).toEqual([false, false, false, true]);
  });
});
