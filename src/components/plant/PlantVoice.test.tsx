import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PlantVoice } from './PlantVoice.tsx';
import { recordSpeech } from '../../utils/recordSpeech.ts';
import { deferred, jsonResponse } from '../../testing/fixtures.ts';

vi.mock('../../utils/recordSpeech.ts', () => ({ recordSpeech: vi.fn(), blobToBase64: vi.fn(async () => 'QUJD') }));

const IDLE = 'Tap the plant and ask about air or health';
const LISTENING = 'Listening… tap again when done';
const SPOKEN = { blob: new Blob(['x']), mime: 'audio/webm' };
const WHERE = { name: 'Pune', lat: 18.52, lon: 73.86 };

let fetchMock: ReturnType<typeof vi.fn>;
let utterance: { onend?: () => void } | undefined;
const speak = vi.fn((u: { onend?: () => void }) => void (utterance = u));
const cancel = vi.fn();

const tap = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const answerBox = () => document.querySelector('p.sr-only');

function startRecording() {
  const result = deferred<typeof SPOKEN | null>();
  const stop = vi.fn(() => result.resolve(SPOKEN));
  vi.mocked(recordSpeech).mockResolvedValue({ result: result.promise, stop });
  return { result, stop };
}

beforeEach(() => {
  localStorage.clear();
  utterance = undefined;
  fetchMock = vi.fn(async () => jsonResponse({ answer: 'Keep windows shut today.' }));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('MediaRecorder', class {});
  vi.stubGlobal('speechSynthesis', { speak, cancel });
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      text: string;
      onend?: () => void;
      onerror?: () => void;
      constructor(text: string) {
        this.text = text;
      }
    },
  );
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: vi.fn() }, configurable: true });
});

afterEach(() => {
  Reflect.deleteProperty(navigator, 'mediaDevices');
  Reflect.deleteProperty(navigator, 'connection');
});

const renderVoice = (location: typeof WHERE | null = WHERE) =>
  render(
    <PlantVoice location={location}>
      <div>plant</div>
    </PlantVoice>,
  );

describe('PlantVoice', () => {
  it('starts idle with one labelled button and a hint', () => {
    renderVoice();
    expect(screen.getByRole('button', { name: IDLE })).toBeInTheDocument();
    expect(screen.getByText(IDLE, { selector: 'p' })).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByText('plant')).toBeInTheDocument();
  });

  it('explains when the browser cannot record', async () => {
    vi.stubGlobal('MediaRecorder', undefined);
    renderVoice();
    await tap(IDLE);
    expect(screen.getByRole('alert')).toHaveTextContent(/can't record audio/);
    expect(recordSpeech).not.toHaveBeenCalled();
  });

  it('shows the listening state and stops when tapped again', async () => {
    const { stop } = startRecording();
    renderVoice();
    await tap(IDLE);
    await tap(LISTENING);
    expect(stop).toHaveBeenCalledOnce();
  });

  it('tells the person to allow the microphone when it is blocked, instead of showing the hint', async () => {
    vi.mocked(recordSpeech).mockRejectedValue(new DOMException('denied', 'NotAllowedError'));
    renderVoice();
    await tap(IDLE);
    expect(await screen.findByRole('alert')).toHaveTextContent(/Microphone is blocked/);
    expect(screen.queryByText(IDLE, { selector: 'p' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: IDLE })).toBeInTheDocument();
  });

  it('says when there is no microphone', async () => {
    vi.mocked(recordSpeech).mockRejectedValue(new DOMException('none', 'NotFoundError'));
    renderVoice();
    await tap(IDLE);
    expect(await screen.findByRole('alert')).toHaveTextContent('No microphone was found');
  });

  it('does not blame the microphone permission for other recording errors', async () => {
    vi.mocked(recordSpeech).mockRejectedValue(new Error('encoder crashed'));
    renderVoice();
    await tap(IDLE);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong while recording. Please try again.',
    );
    expect(screen.queryByText(/Microphone is blocked/)).not.toBeInTheDocument();
  });

  it('says so when nobody spoke, and sends nothing', async () => {
    const { result } = startRecording();
    renderVoice();
    await tap(IDLE);
    result.resolve(null);
    expect(await screen.findByText(/didn't hear anything/)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends the recording with the place, announces the answer and speaks it aloud', async () => {
    startRecording();
    renderVoice();
    await tap(IDLE);
    await tap(LISTENING);
    expect(await screen.findByRole('button', { name: 'Tap to stop' })).toBeInTheDocument();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/voice');
    expect(JSON.parse(String(init.body))).toMatchObject({
      audio: 'QUJD',
      mime: 'audio/webm',
      lowData: false,
      ...WHERE,
    });
    expect(answerBox()).toHaveTextContent('Keep windows shut today.');
    expect(answerBox()).toHaveAttribute('aria-live', 'polite');
    expect(speak).toHaveBeenCalledOnce();
    act(() => utterance?.onend?.());
    expect(await screen.findByRole('button', { name: IDLE })).toBeInTheDocument();
  });

  it("plays the server's audio when it sends one, and returns to idle when it ends", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ answer: 'Keep windows shut today.', audio: 'UklGRg==' }));
    const played: { src: string; onended?: () => void }[] = [];
    vi.stubGlobal(
      'Audio',
      class {
        src: string;
        onended?: () => void;
        onerror?: () => void;
        constructor(src: string) {
          this.src = src;
          played.push(this);
        }
        play() {
          return Promise.resolve();
        }
        pause() {}
      },
    );
    startRecording();
    renderVoice();
    await tap(IDLE);
    await tap(LISTENING);
    await screen.findByRole('button', { name: 'Tap to stop' });
    expect(played[0].src).toBe('data:audio/wav;base64,UklGRg==');
    expect(speak).not.toHaveBeenCalled();
    act(() => played[0].onended?.());
    expect(await screen.findByRole('button', { name: IDLE })).toBeInTheDocument();
  });

  it('returns to idle when the audio cannot be played', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ answer: 'Hello.', audio: 'UklGRg==' }));
    vi.stubGlobal(
      'Audio',
      class {
        onended?: () => void;
        onerror?: () => void;
        play() {
          return Promise.reject(new Error('blocked'));
        }
        pause() {}
      },
    );
    startRecording();
    renderVoice();
    await tap(IDLE);
    await tap(LISTENING);
    expect(await screen.findByRole('button', { name: IDLE })).toBeInTheDocument();
    expect(answerBox()).toHaveTextContent('Hello.');
  });

  it('shows the answer as text and goes idle when the browser cannot speak', async () => {
    vi.stubGlobal('speechSynthesis', undefined);
    startRecording();
    renderVoice();
    await tap(IDLE);
    await tap(LISTENING);
    expect(await screen.findByRole('button', { name: IDLE })).toBeInTheDocument();
    expect(answerBox()).toHaveTextContent('Keep windows shut today.');
  });

  it('stops speaking when tapped during the answer', async () => {
    startRecording();
    renderVoice();
    await tap(IDLE);
    await tap(LISTENING);
    await tap('Tap to stop');
    expect(cancel).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: IDLE })).toBeInTheDocument();
  });

  it('asks the server for text only on a slow connection and does not play audio', async () => {
    Object.defineProperty(navigator, 'connection', { value: { effectiveType: '2g' }, configurable: true });
    const AudioSpy = vi.fn();
    vi.stubGlobal('Audio', AudioSpy);
    startRecording();
    renderVoice();
    await tap(IDLE);
    await tap(LISTENING);
    await screen.findByRole('button', { name: 'Tap to stop' });
    const body = JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body));
    expect(body.lowData).toBe(true);
    expect(answerBox()).toHaveTextContent('Keep windows shut today.');
    expect(AudioSpy).not.toHaveBeenCalled();
  });

  it('shows the server error and returns to idle', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: 'Voice is busy right now.' }, 503));
    startRecording();
    renderVoice();
    await tap(IDLE);
    await tap(LISTENING);
    expect(await screen.findByText('Voice is busy right now.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: IDLE })).toBeInTheDocument();
  });

  it('remembers what the person shares and lets them forget it', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ answer: 'Noted.', remember: 'I cycle to work' }));
    startRecording();
    renderVoice();
    await tap(IDLE);
    await tap(LISTENING);
    expect(await screen.findByText(/Remembering: I cycle to work/)).toBeInTheDocument();
    expect(localStorage.getItem('verdair_lifestyle')).toBe('I cycle to work');
    await userEvent.click(screen.getByRole('button', { name: 'Forget' }));
    expect(screen.queryByText(/Remembering/)).not.toBeInTheDocument();
    expect(localStorage.getItem('verdair_lifestyle')).toBeNull();
  });

  it('does not post anything when there is no place yet', async () => {
    startRecording();
    renderVoice(null);
    await tap(IDLE);
    await tap(LISTENING);
    expect(await screen.findByRole('button', { name: IDLE })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("drops the previous place's answer when the place changes", async () => {
    startRecording();
    const { rerender } = renderVoice();
    await tap(IDLE);
    await tap(LISTENING);
    await screen.findByRole('button', { name: 'Tap to stop' });
    expect(answerBox()).toHaveTextContent('Keep windows shut today.');
    rerender(
      <PlantVoice location={{ name: 'Delhi', lat: 28.6, lon: 77.2 }}>
        <div>plant</div>
      </PlantVoice>,
    );
    expect(answerBox()).toBeEmptyDOMElement();
  });
});
