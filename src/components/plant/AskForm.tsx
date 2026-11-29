import { useState, type FormEvent } from 'react';
import { DARK_BUTTON, FOCUS, SOFT_BORDER, TEXT_STRONG } from '../ui.ts';

const MAX_QUESTION_CHARS = 300;
const INPUT_STYLE = `min-h-11 w-64 max-w-full rounded-xl bg-white px-3 text-base ${SOFT_BORDER} ${FOCUS}`;

interface Props {
  disabled: boolean;
  onAsk: (question: string) => void;
}

function useQuestionDraft(onAsk: (question: string) => void) {
  const [text, setText] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const question = text.trim();
    if (!question) return;
    onAsk(question);
    setText('');
  };
  return { text, setText, submit };
}

/** Typing is the other way to ask: for people who cannot speak or hear, or are somewhere quiet. */
export function AskForm({ disabled, onAsk }: Props) {
  const { text, setText, submit } = useQuestionDraft(onAsk);

  return (
    <form onSubmit={submit} className="mt-3 px-4 flex flex-wrap items-end justify-center gap-2">
      <label className={`flex flex-col gap-1 text-sm font-medium ${TEXT_STRONG}`}>
        Or type your question
        <input
          type="text"
          value={text}
          maxLength={MAX_QUESTION_CHARS}
          autoComplete="off"
          enterKeyHint="send"
          onChange={(event) => setText(event.target.value)}
          className={INPUT_STYLE}
        />
      </label>
      <button type="submit" disabled={disabled} className={`${DARK_BUTTON} disabled:opacity-60`}>
        Ask
      </button>
    </form>
  );
}
