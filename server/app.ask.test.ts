import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handleRequest } from './app.ts';
import { runAssistant } from './assistant/assistant.ts';
import { AiQueueFullError } from './platform/aiGate.ts';
import { isBlockedBot } from './platform/botGuard.ts';
import * as limits from './platform/limits.ts';
import { speechConfigured, synthesize, transcribe } from './services/speech.ts';
import { fakeRequest, fakeResponse, openMeteoFixture, stubFetch, type Reply } from './testHelpers.ts';

vi.mock('./platform/botGuard.ts', () => ({ isBlockedBot: vi.fn() }));
vi.mock('./assistant/assistant.ts', () => ({ runAssistant: vi.fn() }));
vi.mock('./services/speech.ts', () => ({ speechConfigured: vi.fn(), transcribe: vi.fn(), synthesize: vi.fn() }));
vi.mock('./platform/limits.ts', async (orig) => {
  const real = await orig<typeof limits>();
  return { ...real, dailyAiBudgetSpent: vi.fn(real.dailyAiBudgetSpent) };
});

async function call(options: Parameters<typeof fakeRequest>[0]): Promise<Reply> {
  const { res, reply } = fakeResponse();
  await handleRequest(fakeRequest(options), res);
  return reply;
}

const post = (url: string, body: unknown) => call({ method: 'POST', url, body });
const here = { lat: 28.61, lon: 77.2, name: 'Delhi' };

beforeEach(() => {
  vi.mocked(isBlockedBot).mockResolvedValue(false);
  vi.mocked(speechConfigured).mockReturnValue(true);
  vi.mocked(runAssistant).mockResolvedValue({
    answer: 'Stay in.',
    verdict: 'avoid',
    remember: 'I cycle',
    source: 'gemini',
    facts: {} as never,
  });
  vi.mocked(transcribe).mockResolvedValue('Is the air ok?');
  vi.mocked(synthesize).mockResolvedValue('UEFVRElP');
  stubFetch([
    ['air-quality-api', openMeteoFixture.air],
    ['api.open-meteo.com', openMeteoFixture.weather],
  ]);
});

describe('/api/ask', () => {
  it('passes the profile, language and live facts to the assistant', async () => {
    const reply = await post('/api/ask', {
      question: 'Can I run?',
      profile: 'asthma',
      language: 'Hindi',
      lifestyle: 'I cycle',
      ...here,
    });
    expect(reply.status).toBe(200);
    expect(runAssistant).toHaveBeenCalledWith(
      expect.objectContaining({
        question: 'Can I run?',
        profile: 'asthma',
        language: 'Hindi',
        lifestyle: 'I cycle',
        lat: 28.61,
        lon: 77.2,
        facts: expect.objectContaining({ place: 'Delhi', pm25: 80 }),
      }),
    );
  });

  it('refuses bots with 403 before doing any work', async () => {
    vi.mocked(isBlockedBot).mockResolvedValue(true);
    expect((await post('/api/ask', { question: 'hi', ...here })).status).toBe(403);
    expect(runAssistant).not.toHaveBeenCalled();
  });

  it('limits a visitor to 60 questions a minute', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 61; i++) statuses.push((await post('/api/ask', { question: 'hi', lat: 999, lon: 0 })).status);
    expect(statuses.slice(0, 60).every((status) => status === 400)).toBe(true);
    expect(statuses[60]).toBe(429);
  });

  it('stops everyone when the daily AI budget is spent', async () => {
    vi.mocked(limits.dailyAiBudgetSpent).mockResolvedValueOnce(true);
    const reply = await post('/api/ask', { question: 'hi', ...here });
    expect(reply.status).toBe(429);
    expect(JSON.stringify(reply.body)).toMatch(/daily question limit/);
  });

  it('does not charge junk requests to the daily AI budget', async () => {
    vi.mocked(limits.dailyAiBudgetSpent).mockClear();
    await post('/api/ask', { question: 'hi', lat: 'x', lon: 0 });
    await post('/api/ask', { question: '', ...here });
    await post('/api/ask', { question: {}, ...here });
    await post('/api/voice', { audio: 'not base64!', mime: 'audio/webm', ...here });
    expect(limits.dailyAiBudgetSpent).not.toHaveBeenCalled();
    await post('/api/ask', { question: 'hi', ...here });
    expect(limits.dailyAiBudgetSpent).toHaveBeenCalledOnce();
  });

  it('asks for a city when the coordinates are bad', async () => {
    expect((await post('/api/ask', { question: 'hi', lat: 'x', lon: 0 })).status).toBe(400);
  });

  it('rejects an invalid JSON body', async () => {
    expect((await call({ method: 'POST', url: '/api/ask', rawBody: '{x' })).status).toBe(400);
  });

  it('turns an assistant error into 400 with its message', async () => {
    vi.mocked(runAssistant).mockResolvedValue({ error: 'Please type a question.' });
    const reply = await post('/api/ask', { question: '', ...here });
    expect(reply).toMatchObject({ status: 400, body: { error: 'Please type a question.' } });
  });
});

describe('/api/voice', () => {
  const voice = (extra: object = {}) =>
    post('/api/voice', { audio: 'QUJD', mime: 'audio/webm;codecs=opus', ...here, ...extra });

  it('transcribes, answers and returns spoken audio', async () => {
    const reply = await voice();
    expect(reply.body).toEqual({
      transcript: 'Is the air ok?',
      answer: 'Stay in.',
      verdict: 'avoid',
      remember: 'I cycle',
      audio: 'UEFVRElP',
    });
    expect(transcribe).toHaveBeenCalledWith('QUJD', 'audio/webm');
    expect(runAssistant).toHaveBeenCalledWith(
      expect.objectContaining({ question: 'Is the air ok?', profile: undefined, language: undefined }),
    );
  });

  it('skips speech synthesis in low-data mode', async () => {
    const reply = await voice({ lowData: true });
    expect((reply.body as { audio: unknown }).audio).toBeNull();
    expect(synthesize).not.toHaveBeenCalled();
  });

  it('answers 503 when voice is not configured', async () => {
    vi.mocked(speechConfigured).mockReturnValue(false);
    expect((await voice()).status).toBe(503);
  });

  it('answers 422 when no speech was heard', async () => {
    vi.mocked(transcribe).mockResolvedValue('');
    expect((await voice()).status).toBe(422);
    expect(runAssistant).not.toHaveBeenCalled();
  });

  it('answers 502 when transcription fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.mocked(transcribe).mockRejectedValueOnce(new Error('down'));
    expect((await voice()).status).toBe(502);
    vi.mocked(transcribe).mockRejectedValueOnce('odd');
    expect((await voice()).status).toBe(502);
  });

  it('answers 429 when the AI queue is full', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.mocked(transcribe).mockRejectedValueOnce(new AiQueueFullError('gemini'));
    const reply = await voice();
    expect(reply.status).toBe(429);
    expect(JSON.stringify(reply.body)).toMatch(/busy/);
    expect(runAssistant).not.toHaveBeenCalled();
  });

  it.each([
    ['missing audio', { audio: undefined }],
    ['non-string audio', { audio: 5 }],
    ['not base64', { audio: 'not base64!' }],
  ])('answers 400 for %s', async (_name, extra) => {
    expect((await voice(extra)).status).toBe(400);
  });

  it('turns an assistant error into 400', async () => {
    vi.mocked(runAssistant).mockResolvedValue({ error: 'That question could not be processed. Please rephrase it.' });
    expect((await voice()).status).toBe(400);
  });
});
