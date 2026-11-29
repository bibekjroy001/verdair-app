import type { MutableRefObject } from 'react';
import { isSlowConnection } from '../utils/connection.ts';
import { blobToBase64 } from '../utils/recordSpeech.ts';
import { readPreference } from '../utils/preferences.ts';

export interface VoiceLocation {
  name: string;
  lat: number;
  lon: number;
}

export interface VoiceReply {
  answer: string;
  audio: string | null;
  remember?: string;
}

export const ANSWER_ERROR = 'I could not answer that.';

async function readReply(response: Response): Promise<VoiceReply> {
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error || ANSWER_ERROR);
  return data;
}

/** Sends the recorded question to the server and returns its answer. */
export async function postVoice(
  clip: { blob: Blob; mime: string },
  lifestyle: string,
  location: VoiceLocation,
): Promise<VoiceReply> {
  return readReply(
    await fetch('/api/voice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        audio: await blobToBase64(clip.blob),
        mime: clip.mime,
        lifestyle,
        lowData: isSlowConnection(),
        simple: readPreference('simpleAnswers'),
        ...location,
      }),
    }),
  );
}

/** Sends a typed question. The reply has text only: the person chose not to use sound. */
export async function postQuestion(question: string, lifestyle: string, location: VoiceLocation): Promise<VoiceReply> {
  return readReply(
    await fetch('/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, lifestyle, simple: readPreference('simpleAnswers'), ...location }),
    }),
  );
}

/** Plays the server's audio when there is any, otherwise falls back to the browser's own voice. */
export function playAnswer(
  text: string,
  wavBase64: string | null,
  audioRef: MutableRefObject<HTMLAudioElement | null>,
  done: () => void,
) {
  if (wavBase64) {
    const audio = new Audio(`data:audio/wav;base64,${wavBase64}`);
    audioRef.current = audio;
    audio.onended = done;
    audio.onerror = done;
    audio.play().catch(done);
    return;
  }
  if (!window.speechSynthesis) return done();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.onend = done;
  utterance.onerror = done;
  window.speechSynthesis.speak(utterance);
}
