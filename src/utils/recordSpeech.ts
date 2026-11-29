export interface Recording {
  /** Resolves with the audio, or null when nobody spoke. Rejects if the microphone is unavailable. */
  result: Promise<{ blob: Blob; mime: string } | null>;
  /** Ends the recording now and keeps what was said. */
  stop: () => void;
}

const SPEECH_BITRATE_BPS = 16_000;
/** Peak distance from the 128 midpoint, as a fraction of full scale, above which the microphone counts as hearing a voice. */
const VOLUME_THRESHOLD = 0.03;
const MAX_RECORDING_MS = 12_000;
/** Quiet time after the person has spoken that ends the recording. */
const SILENCE_STOP_MS = 1_300;
/** Give up if nobody says anything for this long. */
const NO_SPEECH_TIMEOUT_MS = 7_000;
const POLL_INTERVAL_MS = 100;
const FFT_SIZE = 1024;
/** Byte time-domain samples are centred on 128. */
const SAMPLE_MIDPOINT = 128;

type Audio = { blob: Blob; mime: string } | null;

const MIME_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];

/** The first audio format this browser can record, or '' to let it choose. */
function pickMime(): string {
  return MIME_TYPES.find((mime) => MediaRecorder.isTypeSupported(mime)) ?? '';
}

function createRecorder(stream: MediaStream): { recorder: MediaRecorder; chunks: Blob[] } {
  const mime = pickMime();
  const recorder = new MediaRecorder(stream, {
    ...(mime ? { mimeType: mime } : {}),
    audioBitsPerSecond: SPEECH_BITRATE_BPS,
  });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => event.data.size > 0 && chunks.push(event.data);
  return { recorder, chunks };
}

/** Reads the microphone level on demand: the loudest sample of the last window, from 0 (silence) to 1. */
function createLevelMeter(stream: MediaStream): { peak: () => number; close: () => void } {
  const audioContext = new AudioContext();
  const analyser = audioContext.createAnalyser();
  analyser.fftSize = FFT_SIZE;
  audioContext.createMediaStreamSource(stream).connect(analyser);
  const samples = new Uint8Array(analyser.fftSize);
  return {
    peak: () => {
      analyser.getByteTimeDomainData(samples);
      return samples.reduce((max, sample) => Math.max(max, Math.abs(sample - SAMPLE_MIDPOINT)), 0) / SAMPLE_MIDPOINT;
    },
    close: () => void audioContext.close(),
  };
}

/** Calls `stop` once the person has finished talking, nobody spoke in time, or the recording ran too long. Returns whether voice was heard. */
function createVoiceActivityDetector(peak: () => number, stop: () => void) {
  const startedAt = Date.now();
  let lastVoiceAt = 0;
  let heard = false;
  const timer = setInterval(() => {
    const now = Date.now();
    if (peak() > VOLUME_THRESHOLD) {
      heard = true;
      lastVoiceAt = now;
    }
    const isQuietTooLong = heard ? now - lastVoiceAt > SILENCE_STOP_MS : now - startedAt > NO_SPEECH_TIMEOUT_MS;
    if (isQuietTooLong || now - startedAt > MAX_RECORDING_MS) stop();
  }, POLL_INTERVAL_MS);
  return { heard: () => heard, cancel: () => clearInterval(timer) };
}

/** Records the microphone until the person stops talking, so the server can do the listening. */
export async function recordSpeech(): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true },
  });
  const { recorder, chunks } = createRecorder(stream);
  const meter = createLevelMeter(stream);
  const finish = () => recorder.state !== 'inactive' && recorder.stop();
  const voice = createVoiceActivityDetector(meter.peak, finish);

  const result = new Promise<Audio>((resolve) => {
    recorder.onstop = () => {
      voice.cancel();
      stream.getTracks().forEach((track) => track.stop());
      meter.close();
      resolve(voice.heard() ? { blob: new Blob(chunks, { type: recorder.mimeType }), mime: recorder.mimeType } : null);
    };
  });

  recorder.start();
  return { result, stop: finish };
}

/** The audio as plain base64 text, without the `data:...;base64,` prefix. */
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
