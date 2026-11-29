import { useEffect, useRef, useState } from 'react';
import { errorMessage } from '../utils/errors.ts';
import { humanHeaders } from '../utils/turnstile.ts';

interface Coords {
  lat: number;
  lon: number;
}

/** How long the thank-you message stays before the dialog closes. */
const THANKS_MS = 1200;
const SEND_ERROR = 'Could not send your report. Please try again.';

async function postReport(category: string, coords: Coords) {
  const response = await fetch('/api/community/report', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(await humanHeaders()) },
    body: JSON.stringify({ category, ...coords }),
  });
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || SEND_ERROR);
}

/** Returns the failure message, or null when the report was sent. */
async function sendReport(category: string, coords: Coords): Promise<string | null> {
  try {
    await postReport(category, coords);
    return null;
  } catch (error) {
    return errorMessage(error, SEND_ERROR);
  }
}

/** Sends the report, then shows a short thank-you before closing the dialog. */
export function useReportSubmit(coords: Coords | null, onSubmitted: () => void, onClose: () => void) {
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [sending, setSending] = useState(false);
  const thanksTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(thanksTimer.current), []);

  const submit = async (category: string) => {
    if (sending) return;
    if (!coords) return setError('Pick a city first.');
    setError('');
    setSending(true);
    const failure = await sendReport(category, coords);
    setSending(false);
    if (failure) return setError(failure);
    onSubmitted();
    setSaved(true);
    thanksTimer.current = setTimeout(() => {
      setSaved(false);
      onClose();
    }, THANKS_MS);
  };

  return { error, saved, sending, submit };
}
