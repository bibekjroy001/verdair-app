import type { FormEvent } from 'react';
import type { ReportOption } from '../../../shared/types.ts';
import { DARK_BUTTON, FOCUS, PILL_BUTTON, TEXT_HEADING, TEXT_MUTED, TEXT_STRONG, TILE, TOUCH } from '../ui.ts';

interface CategoryOptionProps {
  id: string;
  label: string;
  description: string;
  selected: boolean;
  onPick: (id: string) => void;
}

const SELECTED_COLORS = 'bg-emerald-50 border-emerald-600';
const UNSELECTED_COLORS = 'bg-zinc-50 border-transparent hover:bg-zinc-100';

function CategoryOption({ id, label, description, selected, onPick }: CategoryOptionProps) {
  const colors = selected ? SELECTED_COLORS : UNSELECTED_COLORS;
  return (
    <button
      type="button"
      onClick={() => onPick(id)}
      aria-pressed={selected}
      className={`${TILE} ${TOUCH} border text-left ${FOCUS} ${colors}`}
    >
      <span className={`block text-sm font-semibold ${TEXT_HEADING}`}>{label}</span>
      <span className={`block text-xs ${TEXT_MUTED}`}>{description}</span>
    </button>
  );
}

interface CategoryPickerProps {
  categories: ReportOption[];
  category: string;
  onPick: (id: string) => void;
}

function CategoryPicker({ categories, category, onPick }: CategoryPickerProps) {
  return (
    <fieldset>
      <legend className={`text-sm font-semibold ${TEXT_STRONG} mb-2`}>What do you see?</legend>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {categories.map((option) => (
          <CategoryOption key={option.id} {...option} selected={category === option.id} onPick={onPick} />
        ))}
      </div>
    </fieldset>
  );
}

interface FormActionsProps {
  sending: boolean;
  canSend: boolean;
  onCancel: () => void;
}

function FormActions({ sending, canSend, onCancel }: FormActionsProps) {
  return (
    <div className="flex justify-end gap-2">
      <button type="button" onClick={onCancel} className={`px-4 ${PILL_BUTTON}`}>
        Cancel
      </button>
      <button type="submit" disabled={sending || !canSend} className={`${DARK_BUTTON} disabled:opacity-60`}>
        {sending ? 'Sending\u2026' : 'Send report'}
      </button>
    </div>
  );
}

interface ReportFormProps {
  categories: ReportOption[];
  category: string;
  onPick: (id: string) => void;
  error: string;
  sending: boolean;
  onSubmit: () => void;
  onCancel: () => void;
}

export function ReportForm({ categories, category, onPick, error, sending, onSubmit, onCancel }: ReportFormProps) {
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-4">
      <CategoryPicker categories={categories} category={category} onPick={onPick} />
      {error && (
        <p role="alert" className="text-sm text-red-800">
          {error}
        </p>
      )}
      <FormActions sending={sending} canSend={category !== ''} onCancel={onCancel} />
    </form>
  );
}
