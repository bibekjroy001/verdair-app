import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { configuredProviders, generateJson } from './llm.ts';

const accept = (d: unknown) => typeof d === 'object' && d !== null && 'ok' in d;
const gemini = (text: string) => ({ candidates: [{ content: { parts: [{ text }] } }] });
const claude = (text: string) => ({ content: [{ text }] });

let fetchMock: ReturnType<typeof vi.fn>;
const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('GEMINI_API_KEY', 'g-key');
  vi.stubEnv('ANTHROPIC_API_KEY', 'a-key');
  vi.stubEnv('LLM_PRIMARY', undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('configuredProviders', () => {
  it('lists only providers that have a key, Gemini first by default', () => {
    expect(configuredProviders()).toEqual(['gemini', 'claude']);
    vi.stubEnv('ANTHROPIC_API_KEY', '');
    expect(configuredProviders()).toEqual(['gemini']);
    vi.stubEnv('GEMINI_API_KEY', '');
    expect(configuredProviders()).toEqual([]);
  });

  it('puts Claude first when LLM_PRIMARY says so', () => {
    vi.stubEnv('LLM_PRIMARY', 'claude');
    expect(configuredProviders()).toEqual(['claude', 'gemini']);
  });
});

describe('generateJson', () => {
  it('returns null without calling anyone when no provider is configured', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    vi.stubEnv('ANTHROPIC_API_KEY', '');
    expect(await generateJson('s', 'u', accept)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends the system and user text to Gemini with the key in a header', async () => {
    fetchMock.mockResolvedValueOnce(answer(gemini('{"ok":1}')));
    const result = await generateJson('SYS', 'USER', accept);
    expect(result).toEqual({ data: { ok: 1 }, provider: 'gemini' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('gemini-2.5-flash:generateContent');
    expect(String(url)).not.toContain('g-key');
    expect(init.headers['x-goog-api-key']).toBe('g-key');
    const body = JSON.parse(init.body);
    expect(body.systemInstruction.parts[0].text).toBe('SYS');
    expect(body.contents[0].parts[0].text).toBe('USER');
  });

  it('honours the model override env vars', async () => {
    vi.stubEnv('GEMINI_MODEL', 'gemini-x');
    fetchMock.mockResolvedValueOnce(answer(gemini('{"ok":1}')));
    await generateJson('s', 'u', accept);
    expect(String(fetchMock.mock.calls[0][0])).toContain('gemini-x:');
    vi.stubEnv('LLM_PRIMARY', 'claude');
    vi.stubEnv('ANTHROPIC_MODEL', 'claude-x');
    fetchMock.mockResolvedValueOnce(answer(claude('{"ok":1}')));
    await generateJson('s', 'u', accept);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).model).toBe('claude-x');
  });

  it('extracts JSON surrounded by prose', async () => {
    fetchMock.mockResolvedValueOnce(answer(gemini('Sure! {"ok":2} hope that helps')));
    expect((await generateJson('s', 'u', accept))?.data).toEqual({ ok: 2 });
  });

  it('falls back to Claude when Gemini errors', async () => {
    fetchMock.mockResolvedValueOnce(answer({}, 503)).mockResolvedValueOnce(answer(claude('{"ok":3}')));
    const result = await generateJson('s', 'u', accept);
    expect(result).toEqual({ data: { ok: 3 }, provider: 'claude' });
    expect(fetchMock.mock.calls[1][1].headers['x-api-key']).toBe('a-key');
    expect(console.warn).toHaveBeenCalledWith('[insight] gemini failed:', 'Gemini 503');
  });

  it('falls back when a provider returns JSON the caller rejects, or no JSON at all', async () => {
    fetchMock.mockResolvedValueOnce(answer(gemini('{"nope":1}'))).mockResolvedValueOnce(answer(claude('{"ok":4}')));
    expect((await generateJson('s', 'u', accept))?.provider).toBe('claude');
    fetchMock.mockResolvedValueOnce(answer(gemini('no json here'))).mockResolvedValueOnce(answer(claude('{"ok":5}')));
    expect((await generateJson('s', 'u', accept))?.provider).toBe('claude');
  });

  it('survives empty provider payloads and malformed JSON', async () => {
    fetchMock.mockResolvedValueOnce(answer({})).mockResolvedValueOnce(answer({ content: [{ text: '{broken}' }] }));
    expect(await generateJson('s', 'u', accept)).toBeNull();
    expect(console.warn).toHaveBeenCalledWith('[insight] claude failed:', expect.any(String));
  });

  it('returns null when every provider fails, logging non-Error rejections', async () => {
    fetchMock.mockRejectedValueOnce('network').mockResolvedValueOnce(answer({}, 500));
    expect(await generateJson('s', 'u', accept)).toBeNull();
    expect(console.warn).toHaveBeenCalledWith('[insight] gemini failed:', 'network');
    expect(console.warn).toHaveBeenCalledWith('[insight] claude failed:', 'Claude 500');
  });
});

