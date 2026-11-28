import React, { useEffect, useRef, useState } from 'react';
import { FOCUS } from './ui';
import { REPORT_CATEGORIES as CATEGORIES } from '../utils/communityCategories';

interface CitizenReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentLocationName: string;
  coords: { lat: number; lon: number } | null;
  onSubmitted: () => void;
}

const THANKS_MS = 1200;
const SEND_ERROR = 'Could not send your report. Please try again.';

async function postReport(category: string, coords: { lat: number; lon: number }) {
  const res = await fetch('/api/community/report', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ category, ...coords }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || SEND_ERROR);
}

function useDialogFocus(isOpen: boolean, onClose: () => void, dialogRef: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement;
    dialogRef.current?.focus();
    return () => (opener instanceof HTMLElement ? opener.focus() : undefined);
  }, [isOpen, dialogRef]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return onClose();
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const items = [...dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled])')];
      const active = document.activeElement;
      const leaving = e.shiftKey ? active === items[0] || active === dialogRef.current : active === items[items.length - 1];
      if (!leaving) return;
      e.preventDefault();
      (e.shiftKey ? items[items.length - 1] : items[0])?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose, dialogRef]);
}

const CategoryPicker: React.FC<{ category: string; onPick: (id: string) => void }> = ({ category, onPick }) => (
  <fieldset>
    <legend className="text-sm font-semibold text-zinc-800 dark:text-zinc-200 mb-2">What do you see?</legend>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      {CATEGORIES.map((c) => (
        <button
          key={c.id}
          type="button"
          onClick={() => onPick(c.id)}
          aria-pressed={category === c.id}
          className={`p-2.5 rounded-xl border text-left ${FOCUS} ${
            category === c.id
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-600'
              : 'bg-zinc-50 dark:bg-zinc-800 border-transparent hover:bg-zinc-100 dark:hover:bg-zinc-700'
          }`}
        >
          <span className="block text-sm font-semibold text-zinc-900 dark:text-zinc-100">{c.label}</span>
          <span className="block text-xs text-zinc-700 dark:text-zinc-400">{c.description}</span>
        </button>
      ))}
    </div>
  </fieldset>
);

/** Mounted fresh for every place (see the key in App), so nothing chosen carries over to another city. */
export const CitizenReportModal: React.FC<CitizenReportModalProps> = ({ isOpen, onClose, currentLocationName, coords, onSubmitted }) => {
  const [category, setCategory] = useState<string>(CATEGORIES[0].id);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [sending, setSending] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const thanksTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useDialogFocus(isOpen, onClose, dialogRef);
  useEffect(() => () => clearTimeout(thanksTimer.current), []);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    if (!coords) {
      setError('Pick a city first.');
      return;
    }
    setError('');
    setSending(true);
    try {
      await postReport(category, coords);
    } catch (err) {
      setError(err instanceof Error ? err.message : SEND_ERROR);
      return;
    } finally {
      setSending(false);
    }
    onSubmitted();
    setSaved(true);
    thanksTimer.current = setTimeout(() => {
      setSaved(false);
      onClose();
    }, THANKS_MS);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.1] p-5 shadow-xl focus:outline-none"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="report-title" className="text-base font-bold text-zinc-900 dark:text-zinc-50">Report smoke or burning</h2>
            <p className="text-sm text-zinc-700 dark:text-zinc-400">
              For <span className="font-semibold">{currentLocationName}</span>. Shared anonymously with neighbours for 24 hours.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`shrink-0 px-2 py-1 rounded-full text-lg leading-none text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 ${FOCUS}`}
          >
            ×
          </button>
        </div>

        {saved ? (
          <p role="status" className="py-10 text-center text-base font-semibold text-emerald-800 dark:text-emerald-400">
            Report shared with your neighbours. Thank you.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <CategoryPicker category={category} onPick={setCategory} />

            {error && <p role="alert" className="text-sm text-red-800 dark:text-red-300">{error}</p>}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className={`px-4 py-2 rounded-full text-sm font-semibold text-zinc-800 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 ${FOCUS}`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={sending}
                className={`px-4 py-2 rounded-full text-sm font-semibold bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 disabled:opacity-60 ${FOCUS}`}
              >
                {sending ? 'Sending\u2026' : 'Send report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
