// @vitest-environment jsdom
import './setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { blobToBase64, recordSpeech } from '../utils/recordSpeech';

let level = 0;
let stopTrack: ReturnType<typeof vi.fn>;
let getUserMedia: ReturnType<typeof vi.fn>;

class FakeRecorder {
  static supported = ['audio/webm'];
  static isTypeSupported = (m: string) => FakeRecorder.supported.includes(m);
  state = 'inactive';
  mimeType: string;
  ondataavailable?: (e: { data: Blob }) => void;
  onstop?: () => void;
  constructor(_stream: unknown, opts: { mimeType?: string }) {
    this.mimeType = opts.mimeType ?? '';
  }
  start() {
    this.state = 'recording';
    this.ondataavailable?.({ data: new Blob(['voice']) });
  }
  stop() {
    this.state = 'inactive';
    this.onstop?.();
  }
}

class FakeAudioContext {
  createAnalyser = () => ({ fftSize: 0, getByteTimeDomainData: (a: Uint8Array) => a.fill(128 + level * 128) });
  createMediaStreamSource = () => ({ connect: () => {} });
  close = async () => {};
}

const tick = (ms: number) => vi.advanceTimersByTime(ms);

beforeEach(() => {
  vi.useFakeTimers();
  level = 0;
  stopTrack = vi.fn();
  getUserMedia = vi.fn(async () => ({ getTracks: () => [{ stop: stopTrack }] }));
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
  vi.stubGlobal('MediaRecorder', FakeRecorder);
  vi.stubGlobal('AudioContext', FakeAudioContext);
});

afterEach(() => Reflect.deleteProperty(navigator, 'mediaDevices'));

describe('recordSpeech', () => {
  it('rejects when the microphone is refused', async () => {
    getUserMedia.mockRejectedValue(new Error('denied'));
    await expect(recordSpeech()).rejects.toThrow('denied');
  });

  it('gives up with null when nobody speaks for 7 seconds and releases the microphone', async () => {
    const rec = await recordSpeech();
    tick(7200);
    await expect(rec.result).resolves.toBeNull();
    expect(stopTrack).toHaveBeenCalled();
  });

  it('keeps the audio once the speaker goes quiet for over a second', async () => {
    const rec = await recordSpeech();
    level = 0.5;
    tick(500);
    level = 0;
    tick(1000);
    const audio = await Promise.race([rec.result, Promise.resolve('still-recording')]);
    expect(audio).toBe('still-recording');
    tick(500);
    const done = await rec.result;
    expect(done?.mime).toBe('audio/webm');
    expect(done?.blob.size).toBeGreaterThan(0);
  });

  it('ends immediately on stop() and keeps what was said', async () => {
    const rec = await recordSpeech();
    level = 0.5;
    tick(200);
    rec.stop();
    expect(await rec.result).toMatchObject({ mime: 'audio/webm' });
  });

  it('returns null from stop() when nothing was heard', async () => {
    const rec = await recordSpeech();
    tick(300);
    rec.stop();
    expect(await rec.result).toBeNull();
  });

  it('stops by itself after 12 seconds of continuous talking', async () => {
    const rec = await recordSpeech();
    level = 0.5;
    tick(12200);
    expect(await rec.result).not.toBeNull();
  });

  it('records without a mime type when none is supported', async () => {
    FakeRecorder.supported = [];
    const rec = await recordSpeech();
    level = 0.5;
    tick(200);
    rec.stop();
    expect((await rec.result)?.mime).toBe('');
    FakeRecorder.supported = ['audio/webm'];
  });
});

describe('blobToBase64', () => {
  it('returns the raw base64 without the data-URL prefix', async () => {
    vi.useRealTimers();
    expect(await blobToBase64(new Blob(['abc']))).toBe('YWJj');
  });
});
