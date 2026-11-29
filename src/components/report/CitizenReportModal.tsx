import { useRef, useState, type ReactNode, type RefObject } from 'react';
import type { ReportOption } from '../../../shared/types.ts';
import { useDialogFocus } from '../../hooks/useDialogFocus.ts';
import { useReportSubmit } from '../../hooks/useReportSubmit.ts';
import { FOCUS, RAISED, TEXT_HEADING, TEXT_MUTED, TOUCH } from '../ui.ts';
import { ReportForm } from './ReportForm.tsx';

interface Coords {
  lat: number;
  lon: number;
}

interface CitizenReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentLocationName: string;
  coords: Coords | null;
  /** The report types, from the server. Empty until the neighbourhood data has loaded. */
  categories: ReportOption[];
  onSubmitted: () => void;
}

interface ReportPanelProps {
  locationName: string;
  coords: Coords | null;
  categories: ReportOption[];
  onClose: () => void;
  onSubmitted: () => void;
}

interface DialogShellProps {
  dialogRef: RefObject<HTMLDivElement | null>;
  onClose: () => void;
  children: ReactNode;
}

const BACKDROP = 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50';
const DIALOG = `w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white p-5 focus:outline-none ${RAISED}`;
const CLOSE_BUTTON = `${TOUCH} shrink-0 flex items-center justify-center rounded-full text-lg leading-none text-zinc-700 hover:bg-zinc-100 ${FOCUS}`;

function ModalHeader({ locationName, onClose }: { locationName: string; onClose: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <h2 id="report-title" className={`text-base font-bold ${TEXT_HEADING}`}>
          Report smoke or burning
        </h2>
        <p className={`text-sm ${TEXT_MUTED}`}>
          For <span className="font-semibold">{locationName}</span>. Shared anonymously with neighbours for 24 hours.
        </p>
      </div>
      <button type="button" onClick={onClose} aria-label="Close" className={CLOSE_BUTTON}>
        ×
      </button>
    </div>
  );
}

function ThanksMessage() {
  return (
    <p role="status" className="py-10 text-center text-base font-semibold text-emerald-800">
      Report shared with your neighbours. Thank you.
    </p>
  );
}

/** The backdrop closes the dialog only when the press starts on it, so a drag that ends there from inside the panel does not. */
function DialogShell({ dialogRef, onClose, children }: DialogShellProps) {
  return (
    <div
      role="presentation"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
      className={BACKDROP}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
        className={DIALOG}
      >
        {children}
      </div>
    </div>
  );
}

function ReportPanel({ locationName, coords, categories, onClose, onSubmitted }: ReportPanelProps) {
  const [pickedCategory, setPickedCategory] = useState('');
  // Until the person picks one, the first category is selected.
  const category = pickedCategory || categories[0]?.id || '';
  const { error, saved, sending, submit } = useReportSubmit(coords, onSubmitted, onClose);

  return (
    <>
      <ModalHeader locationName={locationName} onClose={onClose} />
      {saved ? (
        <ThanksMessage />
      ) : (
        <ReportForm
          categories={categories}
          category={category}
          onPick={setPickedCategory}
          error={error}
          sending={sending}
          onSubmit={() => submit(category)}
          onCancel={onClose}
        />
      )}
    </>
  );
}

/** Mounted fresh for every place (see the key in ReportDialog), so nothing chosen carries over to another city. */
export function CitizenReportModal({ isOpen, onClose, currentLocationName, ...panelProps }: CitizenReportModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(isOpen, onClose, dialogRef);

  if (!isOpen) return null;

  return (
    <DialogShell dialogRef={dialogRef} onClose={onClose}>
      <ReportPanel locationName={currentLocationName} onClose={onClose} {...panelProps} />
    </DialogShell>
  );
}
