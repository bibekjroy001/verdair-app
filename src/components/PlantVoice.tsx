import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FOCUS } from './ui';
import { isSlowConnection } from '../utils/connection';
import { useLifestyle } from '../utils/useLifestyle';
import { blobToBase64, recordSpeech, type Recording } from '../utils/recordSpeech';

type Phase = 'idle' | 'listening' | 'thinking' | 'speaking';

interface Props {
  location: { name: string; lat: number; lon: number } | null;
  children: React.ReactNode;
}

const HINT: Record<Phase, string> = {
  idle: 'Tap the plant and ask about air or health',
  listening: 'Listening\u2026 tap again when done',
  thinking: 'Thinking\u2026',
  speaking: 'Tap to stop',
};

const ANSWER_ERROR = 'I could not answer that.';

function playAnswer(text: string, wavBase64: string | null, audioRef: React.MutableRefObject<HTMLAudioElement | null>, done: () => void) {
  if (wavBase64) {
    const audio = new Audio(`data:audio/wav;base64,${wavBase64}`);
    audioRef.current = audio;
    audio.onended = done;
    audio.onerror = done;
    audio.play().catch(done);
    return;
  }
  if (!window.speechSynthesis) return done();
  const u = new SpeechSynthesisUtterance(text);
  u.onend = done;
  u.onerror = done;
  window.speechSynthesis.speak(u);
}

interface VoiceReply {
  answer: string;
  audio: string | null;
  remember?: string;
}

async function postVoice(rec: { blob: Blob; mime: string }, lifestyle: string, location: NonNullable<Props['location']>): Promise<VoiceReply> {
  const res = await fetch('/api/voice', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ audio: await blobToBase64(rec.blob), mime: rec.mime, lifestyle, lowData: isSlowConnection(), ...location }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || ANSWER_ERROR);
  return data;
}

export const PlantVoice: React.FC<Props> = ({ location, children }) => {
  const [phase, setPhase] = useState<Phase>('idle');
  const [msg, setMsg] = useState({ key: '', notice: '', answer: '' });
  const [lifestyle, setLifestyle] = useLifestyle();
  const recordingRef = useRef<Recording | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const placeKey = location ? `${location.lat},${location.lon}` : '';
  const current = msg.key === placeKey ? msg : { notice: '', answer: '' };
  const setNotice = useCallback((notice: string) => setMsg((m) => ({ key: placeKey, notice, answer: m.key === placeKey ? m.answer : '' })), [placeKey]);
  const setAnswer = useCallback((answer: string) => setMsg((m) => ({ key: placeKey, answer, notice: m.key === placeKey ? m.notice : '' })), [placeKey]);

  const stopSpeaking = useCallback(() => {
    audioRef.current?.pause();
    window.speechSynthesis?.cancel();
  }, []);

  useEffect(() => () => {
    recordingRef.current?.stop();
    stopSpeaking();
  }, [placeKey, stopSpeaking]);

  const speak = useCallback((text: string, wavBase64: string | null) => {
    setPhase('speaking');
    playAnswer(text, wavBase64, audioRef, () => setPhase('idle'));
  }, []);

  const send = useCallback(async (rec: { blob: Blob; mime: string }) => {
    if (!location) return setPhase('idle');
    setPhase('thinking');
    try {
      const data = await postVoice(rec, lifestyle, location);
      setAnswer(data.answer);
      if (data.remember) setLifestyle(data.remember);
      speak(data.answer, data.audio);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : ANSWER_ERROR);
      setPhase('idle');
    }
  }, [location, speak, lifestyle, setLifestyle, setAnswer, setNotice]);

  const onTap = async () => {
    if (phase === 'speaking') {
      stopSpeaking();
      return setPhase('idle');
    }
    if (phase === 'listening') return recordingRef.current?.stop();
    if (phase !== 'idle') return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      return setNotice("This browser can't record audio. Try Chrome, Edge or Safari.");
    }
    setNotice('');
    setAnswer('');
    try {
      const rec = await recordSpeech();
      recordingRef.current = rec;
      setPhase('listening');
      const audio = await rec.result;
      if (!audio) {
        setNotice("I didn't hear anything. Tap the plant and try again.");
        return setPhase('idle');
      }
      await send(audio);
    } catch {
      setNotice('Microphone is blocked. Allow it in your browser settings, then tap the plant again.');
      setPhase('idle');
    }
  };
  const active = phase !== 'idle';

  return (
    <div className="w-full">
      <div className="relative w-full">
        {children}
        <button
          type="button"
          onClick={onTap}
          aria-label={HINT[phase]}
          className={`absolute inset-0 w-full h-full cursor-pointer rounded-3xl ${FOCUS}`}
        >
          {active && phase !== 'thinking' && (
            <span aria-hidden="true" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-56 rounded-full border-2 border-emerald-600/60 motion-safe:animate-ping" />
          )}
        </button>
        <p aria-live="polite" className="pointer-events-none absolute bottom-3 inset-x-0 text-center text-sm font-medium text-zinc-600 dark:text-zinc-400">{current.notice || HINT[phase]}</p>
      </div>
      <p aria-live="polite" className="sr-only">{current.answer}</p>
      {lifestyle && (
        <p className="mt-2 px-4 text-center text-xs text-zinc-600 dark:text-zinc-400">
          Remembering: {lifestyle}{' '}
          <button type="button" onClick={() => setLifestyle('')} className={`underline underline-offset-2 rounded ${FOCUS}`}>Forget</button>
        </p>
      )}
    </div>
  );
};
