import type { IncomingMessage, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { clientIp, readBody, readObject, sendJson, sendPreflight, MAX_BODY_BYTES } from './http.ts';
import { fakeRequest, fakeResponse } from '../testHelpers.ts';

const withBody = (body: unknown) =>
  Object.assign(fakeRequest({ method: 'POST', url: '/' }), { body }) as IncomingMessage;

describe('sendJson', () => {
  it('caches successful public responses with stale-while-revalidate', async () => {
    const { res, reply } = fakeResponse();
    sendJson(res, 200, { a: 1 }, { cacheSeconds: 30 });
    const sent = await reply;
    expect(sent.headers['cache-control']).toBe('public, s-maxage=30, stale-while-revalidate=60');
    expect(sent.headers['x-content-type-options']).toBe('nosniff');
    expect(sent.body).toEqual({ a: 1 });
  });

  it('never caches errors, even when a cache time is given', async () => {
    const { res, reply } = fakeResponse();
    sendJson(res, 500, { e: 1 }, { cacheSeconds: 30 });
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

describe('body size and decoding', () => {
  it('counts bytes, not characters, against the limit', async () => {
    const threeByteChars = '€'.repeat(Math.floor(MAX_BODY_BYTES / 3) + 1); // fewer characters than the limit, more bytes
    expect(threeByteChars.length).toBeLessThan(MAX_BODY_BYTES);
    await expect(readObject(withBody(threeByteChars))).rejects.toThrow();
  });

  it('keeps a character that is split across two stream chunks intact', async () => {
    const bytes = Buffer.from('{"city":"Zürich 🌿"}');
    const split = bytes.indexOf(0xc3) + 1; // between the two bytes of "ü"
    const stream = Object.assign(Readable.from([bytes.subarray(0, split), bytes.subarray(split)]), {
      headers: {},
    }) as unknown as IncomingMessage;
    expect(await readObject(stream)).toEqual({ city: 'Zürich 🌿' });
  });

  it('stops reading a stream that grows past the limit', async () => {
    const stream = Object.assign(Readable.from([Buffer.alloc(MAX_BODY_BYTES), Buffer.alloc(1)]), {
      headers: {},
    }) as unknown as IncomingMessage;
    await expect(readObject(stream)).rejects.toThrow();
  });
});

describe('readBody', () => {
  const post = (extra: Omit<Parameters<typeof fakeRequest>[0], 'url'>) =>
    fakeRequest({ method: 'POST', url: '/', ...extra });

  it('answers 400 for bad JSON and returns null', async () => {
    const { res, reply } = fakeResponse();
    expect(await readBody(post({ rawBody: '{bad' }), res)).toBeNull();
    expect((await reply).status).toBe(400);
  });

  it('answers 413 for an oversized body', async () => {
    const { res, reply } = fakeResponse();
    expect(await readBody(withBody('x'.repeat(MAX_BODY_BYTES + 1)), res as ServerResponse)).toBeNull();
    expect((await reply).status).toBe(413);
  });

  it('returns the object when valid', async () => {
    const { res } = fakeResponse();
    expect(await readBody(post({ body: { ok: true } }), res)).toEqual({ ok: true });
  });

  it.each([
    'application/json',
    'APPLICATION/JSON',
    'application/json; charset=utf-8',
    'application/json;charset=UTF-8',
  ])('accepts the content type %s', async (type) => {
    const { res } = fakeResponse();
    expect(await readBody(post({ body: { ok: 1 }, headers: { 'content-type': type } }), res)).toEqual({ ok: 1 });
  });

  it.each([
    'text/plain',
    'application/x-www-form-urlencoded',
    'multipart/form-data',
    'application/jsonp',
    'text/json',
    '',
    'application/json-patch+json',
  ])('answers 415 for the content type "%s" without reading the body', async (type) => {
    const { res, reply } = fakeResponse();
    expect(await readBody(post({ body: { ok: 1 }, headers: { 'content-type': type } }), res)).toBeNull();
    expect(await reply).toMatchObject({
      status: 415,
      body: { error: 'Send JSON.' },
      headers: { 'cache-control': 'no-store' },
    });
  });

  it('answers 415 when there is no content type at all', async () => {
    const req = post({ body: { ok: 1 } });
    delete req.headers['content-type'];
    const { res, reply } = fakeResponse();
    expect(await readBody(req, res)).toBeNull();
    expect((await reply).status).toBe(415);
  });
});

describe('clientIp', () => {
  const req = (headers: Record<string, string | string[]>, remote?: string) =>
    ({ headers, socket: { remoteAddress: remote } }) as unknown as IncomingMessage;

  it('takes the first address of the platform header, else the socket', () => {
    expect(clientIp(req({ 'x-vercel-forwarded-for': ['203.0.113.1, 10.0.0.1'] }))).toBe('203.0.113.1');
    expect(clientIp(req({}, '203.0.113.3'))).toBe('203.0.113.3');
    expect(clientIp(req({}))).toBe('');
  });

  it('prefers the platform header over the socket address', () => {
    expect(clientIp(req({ 'x-vercel-forwarded-for': '203.0.113.1' }, '198.51.100.9'))).toBe('203.0.113.1');
  });

  it('answers with no address, not the socket, when the platform header is present but not an IP', () => {
    expect(clientIp(req({ 'x-vercel-forwarded-for': 'not-an-ip' }, '198.51.100.9'))).toBe('');
    expect(clientIp(req({ 'x-vercel-forwarded-for': '<script>' }))).toBe('');
  });

  it('accepts IPv6 addresses from either source', () => {
    expect(clientIp(req({ 'x-vercel-forwarded-for': '2001:db8::1, 10.0.0.1' }))).toBe('2001:db8::1');
    expect(clientIp(req({}, '::1'))).toBe('::1');
  });

  it('does not trust x-real-ip, which a caller can set to pick the bucket of another visitor', () => {
    expect(clientIp(req({ 'x-real-ip': '203.0.113.2' }))).toBe('');
    expect(clientIp(req({ 'x-real-ip': '203.0.113.2' }, '203.0.113.3'))).toBe('203.0.113.3');
  });
});
