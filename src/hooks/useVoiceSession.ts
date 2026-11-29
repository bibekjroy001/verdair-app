import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { errorMessage, errorName } from '../utils/errors.ts';
import { recordSpeech, type Recording } from '../utils/recordSpeech.ts';
import { useLifestyle } from './useLifestyle.ts';
import { ANSWER_ERROR, playAnswer, postQuestion, postVoice, type VoiceLocation } from './voiceClient.ts';

export type Phase = 'idle' | 'listening' | 'thinking' | 'speaking';

const NO_RECORDING_SUPPORT = "This browser can't record audio. Try Chrome, Edge or Safari.";
const NOTHING_HEARD = "I didn't hear anything. Tap the plant and try again.";
const MIC_BLOCKED = 'Microphone is blocked. Allow it in your browser settings, then tap the plant again.';
const MIC_MISSING = 'No microphone was found. Connect one, then tap the plant again.';
const RECORDING_FAILED = 'Something went wrong while recording. Please try again.';

/** The error notice and the answer text belong to one place. Switching city drops the old ones. */
function usePlaceMessages(placeKey: string) {
  const [messages, setMessages] = useState({ key: '', notice: '', answer: '' });
  const current = messages.key === placeKey ? messages : { notice: '', answer: '' };
  const setNotice = useCallback(
    (notice: string) =>
      setMessages((old) => ({ key: placeKey, notice, answer: old.key === placeKey ? old.answer : '' })),
    [placeKey],
  );
  const setAnswer = useCallback(
    (answer: string) =>
      setMessages((old) => ({ key: placeKey, answer, notice: old.key === placeKey ? old.notice : '' })),
    [placeKey],
  );
  return { notice: current.notice, answer: current.answer, setNotice, setAnswer };
}

function useSpeaker(setPhase: (phase: Phase) => void) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stop = useCallback(() => {
    audioRef.current?.pause();
    window.speechSynthesis?.cancel();
  }, []);
  const speak = useCallback(
    (text: string, wavBase64: string | null) => {
      setPhase('speaking');
      playAnswer(text, wavBase64, audioRef, () => setPhase('idle'));
    },
    [setPhase],
  );
  return { speak, stop };
}

const canRecord = () => Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== 'undefined';

type AudioClip = { blob: Blob; mime: string };
type SetText = (text: string) => void;

interface SendDeps {
  location: VoiceLocation | null;
  lifestyle: string;
  setLifestyle: (value: string) => void;
  setPhase: (phase: Phase) => void;
  setNotice: SetText;
  setAnswer: SetText;
  speak: (text: string, wavBase64: string | null) => void;
}

function createSendAnswer({ location, lifestyle, setLifestyle, setPhase, setNotice, setAnswer, speak }: SendDeps) {
  return async (clip: AudioClip) => {
    if (!location) return setPhase('idle');
    setPhase('thinking');
    try {
      const reply = await postVoice(clip, lifestyle, location);
      setAnswer(reply.answer);
      if (reply.remember) setLifestyle(reply.remember);
      speak(reply.answer, reply.audio);
    } catch (error) {
      setNotice(errorMessage(error, ANSWER_ERROR));
      setPhase('idle');
    }
  };
}

/** A typed question gets a written answer only, and no sound. */
function createAskText({ location, lifestyle, setLifestyle, setPhase, setNotice, setAnswer }: Omit<SendDeps, 'speak'>) {
  return async (question: string) => {
    if (!location) return;
    setNotice('');
    setAnswer('');
    setPhase('thinking');
    try {
      const reply = await postQuestion(question, lifestyle, location);
      setAnswer(reply.answer);
      if (reply.remember) setLifestyle(reply.remember);
    } catch (error) {
      setNotice(errorMessage(error, ANSWER_ERROR));
    }
    setPhase('idle');
  };
}

interface RecordDeps {
  recordingRef: MutableRefObject<Recording | null>;
  setPhase: (phase: Phase) => void;
  setNotice: SetText;
  clearText: () => void;
  send: (clip: AudioClip) => Promise<void>;
}

function recordingFailure(error: unknown): string {
  const name = errorName(error);
  if (name === 'NotAllowedError' || name === 'SecurityError') return MIC_BLOCKED;
  return name === 'NotFoundError' ? MIC_MISSING : RECORDING_FAILED;
}

async function recordAndSend({ recordingRef, setPhase, setNotice, clearText, send }: RecordDeps) {
  if (!canRecord()) return setNotice(NO_RECORDING_SUPPORT);
  clearText();
  try {
    const recording = await recordSpeech();
    recordingRef.current = recording;
    setPhase('listening');
    const clip = await recording.result;
    if (!clip) {
      setNotice(NOTHING_HEARD);
      return setPhase('idle');
    }
    await send(clip);
  } catch (error) {
    setNotice(recordingFailure(error));
    setPhase('idle');
  }
}

interface TapDeps extends RecordDeps {
  phase: Phase;
  stop: () => void;
}

/** A tap does a different job in each phase: stop talking, finish recording, or start recording. */
async function handleTap({ phase, stop, ...recordDeps }: TapDeps) {
  if (phase === 'speaking') {
    stop();
    return recordDeps.setPhase('idle');
  }
  if (phase === 'listening') return recordDeps.recordingRef.current?.stop();
  if (phase === 'idle') await recordAndSend(recordDeps);
}

/** Ends any recording and speech when the place changes or the page goes away. */
function useStopOnPlaceChange(placeKey: string, recordingRef: MutableRefObject<Recording | null>, stop: () => void) {
  const lastKey = useRef(placeKey);
  const endSession = useCallback(() => {
    recordingRef.current?.stop();
    stop();
  }, [recordingRef, stop]);

  useEffect(() => {
    if (lastKey.current === placeKey) return;
    lastKey.current = placeKey;
    endSession();
  }, [placeKey, endSession]);
  useEffect(() => endSession, [endSession]);
}

export function useVoiceSession(location: VoiceLocation | null) {
  const [phase, setPhase] = useState<Phase>('idle');
  const { lifestyle, setLifestyle } = useLifestyle();
  const placeKey = location ? `${location.lat},${location.lon}` : '';
  const { notice, answer, setNotice, setAnswer } = usePlaceMessages(placeKey);
  const { speak, stop } = useSpeaker(setPhase);
  const recordingRef = useRef<Recording | null>(null);
  const send = createSendAnswer({ location, lifestyle, setLifestyle, setPhase, setNotice, setAnswer, speak });
  const sendText = createAskText({ location, lifestyle, setLifestyle, setPhase, setNotice, setAnswer });
  useStopOnPlaceChange(placeKey, recordingRef, stop);

  const clearText = () => {
    setNotice('');
    setAnswer('');
  };
  const onTap = () => handleTap({ phase, stop, recordingRef, setPhase, setNotice, clearText, send });

  const askText = (question: string) => (phase === 'idle' ? sendText(question) : undefined);

  return { phase, notice, answer, lifestyle, forgetLifestyle: () => setLifestyle(''), onTap, askText };
}
