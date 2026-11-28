export interface Recording {
  /** Resolves with the audio, or null when nobody spoke. Rejects if the microphone is unavailable. */
  result: Promise<{ blob: Blob; mime: string } | null>;
  /** Ends the recording now and keeps what was said. */
  stop: () => void;
}

const SPEECH_BITRATE = 16000;
const SPEECH_LEVEL = 0.03;
const MAX_MS = 12000;
const SILENCE_MS = 1300;
const NO_SPEECH_MS = 7000;

function pickMime(): string {
  return ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
}

/** Records the microphone until the person stops talking, so the server can do the listening. */
export async function recordSpeech(): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const mime = pickMime();
  const recorder = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: SPEECH_BITRATE });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);

  const ctx = new AudioContext();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  ctx.createMediaStreamSource(stream).connect(analyser);
  const samples = new Uint8Array(analyser.fftSize);

  const startedAt = Date.now();
  let lastVoice = 0;
  let heard = false;

  const finish = () => recorder.state !== 'inactive' && recorder.stop();
  const timer = setInterval(() => {
    analyser.getByteTimeDomainData(samples);
    const peak = samples.reduce((m, s) => Math.max(m, Math.abs(s - 128)), 0) / 128;
    const now = Date.now();
    if (peak > SPEECH_LEVEL) {
      heard = true;
      lastVoice = now;
    }
    if (heard ? now - lastVoice > SILENCE_MS : now - startedAt > NO_SPEECH_MS) finish();
    else if (now - startedAt > MAX_MS) finish();
  }, 100);

  const result = new Promise<{ blob: Blob; mime: string } | null>((resolve) => {
    recorder.onstop = () => {
      clearInterval(timer);
      stream.getTracks().forEach((t) => t.stop());
      void ctx.close();
      resolve(heard ? { blob: new Blob(chunks, { type: recorder.mimeType }), mime: recorder.mimeType } : null);
    };
  });

  recorder.start();
  return { result, stop: finish };
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
