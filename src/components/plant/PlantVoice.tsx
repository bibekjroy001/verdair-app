import type { ReactNode } from 'react';
import { useVoiceSession, type Phase } from '../../hooks/useVoiceSession.ts';
import type { VoiceLocation } from '../../hooks/voiceClient.ts';
import { FOCUS, TEXT_BODY, TEXT_SUBTLE, TOUCH, UNDERLINED } from '../ui.ts';
import { AskForm } from './AskForm.tsx';

interface Props {
  location: VoiceLocation | null;
  children: ReactNode;
}

const HINT: Record<Phase, string> = {
  idle: 'Tap the plant and ask about air or health',
  listening: 'Listening… tap again when done',
  thinking: 'Thinking…',
  speaking: 'Tap to stop',
};

const HINT_STYLE = `pointer-events-none absolute bottom-3 inset-x-0 text-center text-sm font-medium ${TEXT_SUBTLE}`;
// Always in the DOM so screen readers announce the change; it is only visible while it holds an answer.
const ANSWER_STYLE = `mx-4 mt-2 rounded-2xl bg-white/90 border border-black/[0.08] p-4 text-base leading-relaxed ${TEXT_BODY}`;
const PULSE =
  'absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-56 rounded-full border-2 border-emerald-600/60 motion-safe:animate-ping';

function TapTarget({ phase, onTap }: { phase: Phase; onTap: () => void }) {
  const isPulsing = phase === 'listening' || phase === 'speaking';

  return (
    <button
      type="button"
      onClick={onTap}
      aria-label={HINT[phase]}
      className={`absolute inset-0 w-full h-full cursor-pointer rounded-3xl ${FOCUS}`}
    >
      {isPulsing && <span aria-hidden="true" className={PULSE} />}
    </button>
  );
}

/** Shows the error if there is one, otherwise what the plant is doing now. */
function Hint({ phase, notice }: { phase: Phase; notice: string }) {
  if (notice) {
    return (
      <p role="alert" className={HINT_STYLE}>
        {notice}
      </p>
    );
  }
  return (
    <p aria-live="polite" className={HINT_STYLE}>
      {HINT[phase]}
    </p>
  );
}

function RememberedLifestyle({ lifestyle, onForget }: { lifestyle: string; onForget: () => void }) {
  return (
    <p className={`mt-1 px-4 flex flex-wrap items-center justify-center text-center text-sm ${TEXT_SUBTLE}`}>
      Remembering: {lifestyle}
      <button type="button" onClick={onForget} className={`${TOUCH} px-2 ${UNDERLINED} ${FOCUS}`}>
        Forget
      </button>
    </p>
  );
}

export function PlantVoice({ location, children }: Props) {
  const { phase, notice, answer, lifestyle, forgetLifestyle, onTap, askText } = useVoiceSession(location);

  return (
    <div className="w-full">
      <div className="relative w-full">
        {children}
        <TapTarget phase={phase} onTap={onTap} />
        <Hint phase={phase} notice={notice} />
      </div>
      <AskForm disabled={!location || phase !== 'idle'} onAsk={askText} />
      <p aria-live="polite" data-testid="answer" className={answer ? ANSWER_STYLE : 'sr-only'}>
        {answer}
      </p>
      {lifestyle && <RememberedLifestyle lifestyle={lifestyle} onForget={forgetLifestyle} />}
    </div>
  );
}
