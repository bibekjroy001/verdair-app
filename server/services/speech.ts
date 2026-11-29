import { z } from 'zod';
import { AiQueueFullError, waitForAiTurn } from '../platform/aiGate.ts';
import { config } from '../platform/config.ts';
import { errorMessage } from '../platform/errors.ts';
import { GeminiReplySchema, type GeminiReply } from './geminiReply.ts';

const MODELS_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

/** Tried in order. The first model that answers wins. A model set in the environment goes first. */
const TTS_FALLBACKS = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts', 'gemini-2.5-flash-preview-tts'];
const STT_FALLBACKS = ['gemini-flash-lite-latest', 'gemini-3-flash-preview'];

const withOverride = (override: string | undefined, fallbackModels: string[]): string[] =>
  override ? [override, ...fallbackModels] : fallbackModels;

const STT_TIMEOUT_MS = 12000;
const TTS_TIMEOUT_MS = 15000;
const STT_MAX_TOKENS = 300;

export const speechConfigured = (): boolean => Boolean(config.geminiKey);

async function callGemini(model: string, body: unknown, timeoutMs: number): Promise<GeminiReply> {
  const signal = AbortSignal.timeout(timeoutMs);
  await waitForAiTurn('gemini', timeoutMs);
  const response = await fetch(`${MODELS_URL}/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.geminiKey ?? '' },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) throw new Error(`Gemini ${model} ${response.status}: ${(await response.text()).slice(0, 160)}`);
  const parsed = GeminiReplySchema.safeParse(await response.json());
  if (!parsed.success) throw new Error(`Gemini ${model} returned malformed data`);
  return parsed.data;
}

/** Tries each speech-to-text model in turn. If all of them fail, it throws the last error. */
async function firstAnswer(models: string[], body: unknown): Promise<GeminiReply> {
  let lastError: unknown;
  for (const model of models) {
    try {
      return await callGemini(model, body, STT_TIMEOUT_MS);
    } catch (err) {
      if (err instanceof AiQueueFullError) throw err; // the other models share the same queue
      lastError = err;
    }
  }
  throw lastError;
}

const TranscriptSchema = z.object({ text: z.string() });

/** We ask the model for {"text": "..."}. Any other reply counts as no speech. */
function parseTranscript(raw: string): string {
  try {
    const parsed = TranscriptSchema.safeParse(JSON.parse(raw.match(/\{[\s\S]*\}/)?.[0] ?? '{}'));
    return parsed.success ? parsed.data.text.trim() : '';
  } catch {
    return '';
  }
}

const TRANSCRIBE_PROMPT =
  'Transcribe the speech in this audio exactly, in the language spoken. Reply as JSON: {"text": string}. If there is no clear speech, reply {"text": ""}.';

/** Speech to text, in any language. Returns an empty string when there is no clear speech. */
export async function transcribe(audioBase64: string, mimeType: string): Promise<string> {
  const body = {
    contents: [{ role: 'user', parts: [{ inlineData: { mimeType, data: audioBase64 } }, { text: TRANSCRIBE_PROMPT }] }],
    generationConfig: { temperature: 0, maxOutputTokens: STT_MAX_TOKENS, responseMimeType: 'application/json' },
  };
  const data = await firstAnswer(withOverride(config.sttModelOverride, STT_FALLBACKS), body);
  return parseTranscript(data.candidates?.[0]?.content?.parts?.[0]?.text ?? '');
}

/** The model gives 24,000 samples a second. Speech sounds fine at 16,000, which makes the download a third smaller. */
const SOURCE_SAMPLE_RATE = 24000;
const OUTPUT_SAMPLE_RATE = 16000;
/** Each sample is a 16-bit number, which takes two bytes. */
const BYTES_PER_SAMPLE = 2;

/** Lowers the sample rate by blending the two nearest original samples for each new one. */
function downsample(pcm: Buffer): Buffer {
  const wholeSamples = pcm.subarray(0, pcm.length - (pcm.length % BYTES_PER_SAMPLE));
  const input = new Int16Array(Uint8Array.from(wholeSamples).buffer);
  const outputLength = Math.floor((input.length * OUTPUT_SAMPLE_RATE) / SOURCE_SAMPLE_RATE);
  const output = Buffer.alloc(outputLength * BYTES_PER_SAMPLE);
  for (let i = 0; i < outputLength; i++) {
    const sourcePosition = (i * SOURCE_SAMPLE_RATE) / OUTPUT_SAMPLE_RATE;
    const before = Math.floor(sourcePosition);
    const fraction = sourcePosition - before;
    const sample = input[before] * (1 - fraction) + (input[before + 1] ?? input[before]) * fraction;
    output.writeInt16LE(Math.round(sample), i * BYTES_PER_SAMPLE);
  }
  return output;
}

const WAV_HEADER_BYTES = 44;
const WAV_BITS_PER_SAMPLE = 16;
const WAV_FORMAT_PCM = 1;
const WAV_MONO = 1;

/** Puts raw mono 16-bit audio inside a WAV file, so a browser can play it. */
function pcmToWav(pcm: Buffer, sampleRate = OUTPUT_SAMPLE_RATE): Buffer {
  const header = Buffer.alloc(WAV_HEADER_BYTES);
  header.write('RIFF', 0);
  header.writeUInt32LE(WAV_HEADER_BYTES - 8 + pcm.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16); // size of the format block
  header.writeUInt16LE(WAV_FORMAT_PCM, 20);
  header.writeUInt16LE(WAV_MONO, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * BYTES_PER_SAMPLE, 28); // bytes per second
  header.writeUInt16LE(BYTES_PER_SAMPLE, 32); // bytes per sample frame
  header.writeUInt16LE(WAV_BITS_PER_SAMPLE, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

/** Text to speech. Returns the audio as base64 WAV, or null so the caller can reply without sound. */
export async function synthesize(text: string): Promise<string | null> {
  const body = {
    contents: [{ parts: [{ text }] }],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: config.voice } } },
    },
  };
  for (const model of withOverride(config.ttsModelOverride, TTS_FALLBACKS)) {
    try {
      const data = await callGemini(model, body, TTS_TIMEOUT_MS);
      const audioBase64 = data.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (audioBase64) return pcmToWav(downsample(Buffer.from(audioBase64, 'base64'))).toString('base64');
    } catch (error) {
      console.warn(`[speech] tts ${model} failed:`, errorMessage(error));
      if (error instanceof AiQueueFullError) return null;
    }
  }
  return null;
}
