import type { IncomingMessage, ServerResponse } from 'node:http';
import { describe, expect, it } from 'vitest';
import { clientIp, readBody, readObject, sendJson, sendPreflight, MAX_BODY_BYTES } from './http.ts';
import { fakeRequest, fakeResponse } from './testHelpers.ts';

const withBody = (body: unknown) => Object.assign(fakeRequest({ url: '/' }), { body }) as IncomingMessage;

describe('sendJson', () => {
  it('caches successful public responses with stale-while-revalidate', async () => {
    const { res, reply } = fakeResponse();
    sendJson(res, 200, { a: 1 }, 30);
    const r = await reply;
    expect(r.headers['cache-control']).toBe('public, s-maxage=30, stale-while-revalidate=60');
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.body).toEqual({ a: 1 });
  });

  it('never caches errors, even when a cache time is given', async () => {
    const { res, reply } = fakeResponse();
    sendJson(res, 500, { e: 1 }, 30);
    expect((await reply).headers['cache-control']).toBe('no-store');
  });

  it('defaults to no-store', async () => {
    const { res, reply } = fakeResponse();
    sendJson(res, 200, {});
    expect((await reply).headers['cache-control']).toBe('no-store');
  });
});

describe('sendPreflight', () => {
  it('answers 204 with no body', async () => {
    const { res, reply } = fakeResponse();
    sendPreflight(res);
    expect(await reply).toMatchObject({ status: 204, body: null });
  });
});

describe('readObject', () => {
  it('parses a streamed JSON body, and treats an empty one as {}', async () => {
    expect(await readObject(fakeRequest({ url: '/', body: { a: 1 } }))).toEqual({ a: 1 });
    expect(await readObject(fakeRequest({ url: '/' }))).toEqual({});
  });

  it('uses a body the platform already parsed', async () => {
    expect(await readObject(withBody({ a: 2 }))).toEqual({ a: 2 });
    expect(await readObject(withBody(null))).toEqual({});
  });

  it('parses a pre-parsed string body and caps its size', async () => {
    expect(await readObject(withBody('{"a":3}'))).toEqual({ a: 3 });
    expect(await readObject(withBody(''))).toEqual({});
    await expect(readObject(withBody('x'.repeat(MAX_BODY_BYTES + 1)))).rejects.toThrow();
  });
});

describe('readBody', () => {
  it('answers 400 for bad JSON and returns null', async () => {
    const { res, reply } = fakeResponse();
    expect(await readBody(fakeRequest({ url: '/', rawBody: '{bad' }), res)).toBeNull();
    expect((await reply).status).toBe(400);
  });

  it('answers 413 for an oversized body', async () => {
    const { res, reply } = fakeResponse();
    expect(await readBody(withBody('x'.repeat(MAX_BODY_BYTES + 1)), res as ServerResponse)).toBeNull();
    expect((await reply).status).toBe(413);
  });

  it('returns the object when valid', async () => {
    const { res } = fakeResponse();
    expect(await readBody(fakeRequest({ url: '/', body: { ok: true } }), res)).toEqual({ ok: true });
  });
});

describe('clientIp', () => {
  const req = (headers: Record<string, string | string[]>, remote?: string) =>
    ({ headers, socket: { remoteAddress: remote } }) as unknown as IncomingMessage;

  it('takes the first address of a list and falls back to x-real-ip, then the socket', () => {
    expect(clientIp(req({ 'x-vercel-forwarded-for': ['203.0.113.1, 10.0.0.1'] }))).toBe('203.0.113.1');
    expect(clientIp(req({ 'x-real-ip': '203.0.113.2' }))).toBe('203.0.113.2');
    expect(clientIp(req({}, '203.0.113.3'))).toBe('203.0.113.3');
    expect(clientIp(req({}))).toBe('');
  });
});
