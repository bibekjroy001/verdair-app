const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

const TTS_MODELS = [process.env.GEMINI_TTS_MODEL, 'gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts', 'gemini-2.5-flash-preview-tts'].filter(Boolean) as string[];
const STT_MODELS = [process.env.GEMINI_STT_MODEL, 'gemini-flash-lite-latest', 'gemini-3-flash-preview'].filter(Boolean) as string[];

export const speechConfigured = (): boolean => Boolean(process.env.GEMINI_API_KEY);

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string; inlineData?: { data?: string } }[] } }[];
}

async function gemini(model: string, body: unknown, timeoutMs: number): Promise<GeminiResponse> {
  const res = await fetch(`${BASE}/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY! },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`Gemini ${model} ${res.status}: ${(await res.text()).slice(0, 160)}`);
  return (await res.json()) as GeminiResponse;
}

/** Speech to text, any language. Returns '' when there is no clear speech. */
export async function transcribe(audioBase64: string, mimeType: string): Promise<string> {
  const body = {
    contents: [{
      role: 'user',
      parts: [
        { inlineData: { mimeType, data: audioBase64 } },
        { text: 'Transcribe the speech in this audio exactly, in the language spoken. Reply as JSON: {"text": string}. If there is no clear speech, reply {"text": ""}.' },
      ],
    }],
    generationConfig: { temperature: 0, maxOutputTokens: 300, responseMimeType: 'application/json' },
  };
  let data: GeminiResponse | undefined;
  let lastError: unknown;
  for (const model of STT_MODELS) {
    try {
      data = await gemini(model, body, 12000);
      break;
    } catch (err) {
      lastError = err;
    }
  }
  if (!data) throw lastError;
  const raw = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  try {
    const text = JSON.parse(raw.match(/\{[\s\S]*\}/)?.[0] ?? '{}').text;
    return typeof text === 'string' ? text.trim() : '';
  } catch {
    return '';
  }
}

const SOURCE_RATE = 24000;
const OUTPUT_RATE = 16000;

/** Speech needs far less than 24 kHz, so resample to 16 kHz to cut the download by a third. */
function downsample(pcm: Buffer): Buffer {
  const input = new Int16Array(Uint8Array.from(pcm.subarray(0, pcm.length - (pcm.length % 2))).buffer);
  const length = Math.floor((input.length * OUTPUT_RATE) / SOURCE_RATE);
  const out = Buffer.alloc(length * 2);
  for (let i = 0; i < length; i++) {
    const pos = (i * SOURCE_RATE) / OUTPUT_RATE;
    const a = Math.floor(pos);
    const frac = pos - a;
    const sample = input[a] * (1 - frac) + (input[a + 1] ?? input[a]) * frac;
    out.writeInt16LE(Math.round(sample), i * 2);
  }
  return out;
}

function pcmToWav(pcm: Buffer, sampleRate = OUTPUT_RATE): Buffer {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

/** Text to speech. Returns base64 WAV, or null so the caller can fall back. */
export async function synthesize(text: string): Promise<string | null> {
  const body = {
    contents: [{ parts: [{ text }] }],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: process.env.GEMINI_VOICE || 'Kore' } } },
    },
  };
  for (const model of TTS_MODELS) {
    try {
      const data = await gemini(model, body, 15000);
      const b64 = data.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (b64) return pcmToWav(downsample(Buffer.from(b64, 'base64'))).toString('base64');
    } catch (err) {
      console.warn(`[speech] tts ${model} failed:`, err instanceof Error ? err.message : err);
    }
  }
  return null;
}