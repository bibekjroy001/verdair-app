import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AiQueueFullError, waitForAiTurn } from '../platform/aiGate.ts';
import { speechConfigured, synthesize, transcribe } from './speech.ts';

let fetchMock: ReturnType<typeof vi.fn>;
const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
const fail = (status: number, text = 'denied') => new Response(text, { status });
const stt = (text: string) => ok({ candidates: [{ content: { parts: [{ text }] } }] });
const tts = (pcm: Buffer) =>
  ok({ candidates: [{ content: { parts: [{ inlineData: { data: pcm.toString('base64') } }] } }] });
const urlOf = (i: number) => String(fetchMock.mock.calls[i][0]);

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('GEMINI_API_KEY', 'key');
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('speechConfigured', () => {
  it('needs a Gemini key', () => {
    expect(speechConfigured()).toBe(true);
    vi.stubEnv('GEMINI_API_KEY', '');
    expect(speechConfigured()).toBe(false);
  });
});

describe('transcribe', () => {
  it('sends the audio with its mime type and returns trimmed text', async () => {
    fetchMock.mockResolvedValueOnce(stt('{"text":"  is the air safe?  "}'));
    expect(await transcribe('QUJD', 'audio/webm')).toBe('is the air safe?');
    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers['x-goog-api-key']).toBe('key');
    expect(urlOf(0)).not.toContain('key');
    const part = JSON.parse(init.body).contents[0].parts[0].inlineData;
    expect(part).toEqual({ mimeType: 'audio/webm', data: 'QUJD' });
  });

  it('finds JSON inside surrounding prose', async () => {
    fetchMock.mockResolvedValueOnce(stt('Here: {"text":"hello"} done'));
    expect(await transcribe('QUJD', 'audio/webm')).toBe('hello');
  });

  it.each([
    ['empty text', '{"text":""}'],
    ['no JSON', 'sorry'],
    ['broken JSON', '{text: nope}'],
    ['non-string text', '{"text":42}'],
    ['no text key', '{}'],
  ])('returns an empty string for %s', async (_name, raw) => {
    fetchMock.mockResolvedValueOnce(stt(raw));
    expect(await transcribe('QUJD', 'audio/webm')).toBe('');
  });

  it('returns an empty string when the response has no candidates', async () => {
    fetchMock.mockResolvedValueOnce(ok({}));
    expect(await transcribe('QUJD', 'audio/webm')).toBe('');
  });

  it('treats a reply of the wrong shape as a failed model and moves on', async () => {
    fetchMock
      .mockResolvedValueOnce(ok({ candidates: [{ content: { parts: 'text' } }] }))
      .mockResolvedValueOnce(stt('{"text":"ok"}'));
    expect(await transcribe('QUJD', 'audio/webm')).toBe('ok');
    expect(urlOf(1)).toContain('gemini-3-flash-preview');
  });

  it('tries the next speech model when the first fails', async () => {
    fetchMock.mockResolvedValueOnce(fail(503)).mockResolvedValueOnce(stt('{"text":"hi"}'));
    expect(await transcribe('QUJD', 'audio/webm')).toBe('hi');
    expect(urlOf(0)).toContain('gemini-flash-lite-latest');
    expect(urlOf(1)).toContain('gemini-3-flash-preview');
  });

  it('throws the last error when every model fails', async () => {
    fetchMock.mockResolvedValueOnce(fail(503)).mockResolvedValueOnce(fail(429, 'quota'));
    await expect(transcribe('QUJD', 'audio/webm')).rejects.toThrow(/429: quota/);
  });
});

describe('synthesize', () => {
  const samples = (sampleCount: number) => {
    const pcm = Buffer.alloc(sampleCount * 2);
    for (let i = 0; i < sampleCount; i++) pcm.writeInt16LE((i * 100) % 20000, i * 2);
    return pcm;
  };

  it('returns a base64 WAV resampled from 24 kHz to 16 kHz', async () => {
    fetchMock.mockResolvedValueOnce(tts(samples(24000)));
    const wav = Buffer.from((await synthesize('Hello'))!, 'base64');
    expect(wav.toString('ascii', 0, 4)).toBe('RIFF');
    expect(wav.toString('ascii', 8, 16)).toBe('WAVEfmt ');
    expect(wav.readUInt32LE(24)).toBe(16000);
    expect(wav.readUInt16LE(22)).toBe(1);
    expect(wav.readUInt32LE(40)).toBe(32000);
    expect(wav.length).toBe(44 + 32000);
    expect(wav.readInt16LE(44 + 2 * 2)).toBe(300);
  });

  it('ignores a trailing odd byte in the audio', async () => {
    fetchMock.mockResolvedValueOnce(tts(Buffer.concat([samples(30), Buffer.from([1])])));
    const wav = Buffer.from((await synthesize('Hi'))!, 'base64');
    expect(wav.readUInt32LE(40)).toBe(40);
  });

  it('asks for audio with the configured voice, Kore by default', async () => {
    fetchMock.mockResolvedValue(tts(samples(30)));
    await synthesize('Hi');
    const voice = (i: number) =>
      JSON.parse(fetchMock.mock.calls[i][1].body).generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig
        .voiceName;
    expect(voice(0)).toBe('Kore');
    vi.stubEnv('GEMINI_VOICE', 'Puck');
    await synthesize('Hi');
    expect(voice(1)).toBe('Puck');
  });

  it('moves on to the next model after an error or an empty reply', async () => {
    fetchMock
      .mockResolvedValueOnce(fail(500))
      .mockResolvedValueOnce(ok({}))
      .mockResolvedValueOnce(tts(samples(30)));
    expect(await synthesize('Hi')).toEqual(expect.any(String));
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(console.warn).toHaveBeenCalledTimes(1);
  });

  it('returns null, so the browser can speak instead, when every model fails', async () => {
    fetchMock.mockResolvedValueOnce(fail(500)).mockRejectedValueOnce('offline').mockResolvedValueOnce(fail(500));
    expect(await synthesize('Hi')).toBeNull();
    expect(console.warn).toHaveBeenCalledTimes(3);
  });
});

describe('when the Gemini queue is full', () => {
  beforeEach(async () => {
    vi.stubEnv('AI_CALLS_PER_MINUTE', '1');
    for (let i = 0; i < 5; i++) await waitForAiTurn('gemini', 1000);
  });

  it('transcribe throws at once instead of trying every model', async () => {
    await expect(transcribe('QUJD', 'audio/webm')).rejects.toBeInstanceOf(AiQueueFullError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('synthesize returns null after one refusal, so the answer arrives without sound', async () => {
    expect(await synthesize('Hi')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(console.warn).toHaveBeenCalledTimes(1);
  });
});
