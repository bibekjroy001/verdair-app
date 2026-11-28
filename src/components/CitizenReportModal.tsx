import React, { useEffect, useState } from 'react';
import { validateIncidentReport } from '../utils/security';
import { FOCUS, INPUT } from './ui';
import { REPORT_CATEGORIES as CATEGORIES } from '../utils/communityCategories';

interface CitizenReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentLocationName: string;
  coords: { lat: number; lon: number } | null;
  onSubmitted: () => void;
}

export interface IncidentReport {
  id: string;
  category: string;
  categoryLabel: string;
  location: string;
  notes: string;
  timestamp: string;
}


const STORAGE_KEY = 'aeroguard_incident_reports';

function loadReports(): IncidentReport[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
  } catch {
    return [];
  }
}

export const CitizenReportModal: React.FC<CitizenReportModalProps> = ({ isOpen, onClose, currentLocationName, coords, onSubmitted }) => {
  const [category, setCategory] = useState('waste_burning');
  const [locationText, setLocationText] = useState(currentLocationName);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [sending, setSending] = useState(false);
  const [reports, setReports] = useState<IncidentReport[]>(loadReports);

  useEffect(() => setLocationText(currentLocationName), [currentLocationName]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    const check = validateIncidentReport({ category, notes, location: locationText });
    if (!check.valid) {
      setError(check.error || 'Please check your report and try again.');
      return;
    }
    setError('');
    if (!coords) {
      setError('Pick a city first.');
      return;
    }
    setSending(true);
    try {
      const res = await fetch('/api/community/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, ...coords }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'Could not send your report. Please try again.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send your report. Please try again.');
      setSending(false);
      return;
    }
    setSending(false);
    onSubmitted();
    const report: IncidentReport = {
      id: `rep_${Date.now()}`,
      category,
      categoryLabel: CATEGORIES.find((c) => c.id === category)?.label ?? 'Smoke report',
      location: locationText.trim() || currentLocationName,
      notes: check.cleanNotes || 'Active smoke or burning seen.',
      timestamp: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
    };
    const next = [report, ...reports].slice(0, 15);
    setReports(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // storage full or blocked; the report still shows in this session
    }
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      setNotes('');
      onClose();
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.1] p-5 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="report-title" className="text-base font-bold text-zinc-900 dark:text-zinc-50">Report smoke or burning</h2>
            <p className="text-sm text-zinc-700 dark:text-zinc-400">Your report is shared anonymously with neighbours for 24 hours.</p>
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
            <fieldset>
              <legend className="text-sm font-semibold text-zinc-800 dark:text-zinc-200 mb-2">What do you see?</legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategory(c.id)}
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

            <div>
              <label htmlFor="report-place" className="block text-sm font-semibold text-zinc-800 dark:text-zinc-200 mb-1">Where?</label>
              <input
                id="report-place"
                type="text"
                value={locationText}
                onChange={(e) => setLocationText(e.target.value)}
                placeholder="Landmark or street"
                className={INPUT}
              />
            </div>

            <div>
              <label htmlFor="report-notes" className="block text-sm font-semibold text-zinc-800 dark:text-zinc-200 mb-1">Details (optional)</label>
              <textarea
                id="report-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="What is burning, and for how long?"
                className={`${INPUT} resize-none`}
              />
            </div>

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
                className={`px-4 py-2 rounded-full text-sm font-semibold bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 ${FOCUS}`}
              >
                {sending ? 'Sending…' : 'Send report'}
              </button>
            </div>
          </form>
        )}

        {reports.length > 0 && (
          <div className="mt-5 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
            <h3 className="text-xs font-semibold text-emerald-800 dark:text-emerald-400 mb-1">Your recent reports</h3>
            <ul className="text-sm text-zinc-700 dark:text-zinc-300 space-y-0.5">
              {reports.slice(0, 3).map((r) => (
                <li key={r.id} className="truncate">{r.categoryLabel} · {r.location} · {r.timestamp}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};
