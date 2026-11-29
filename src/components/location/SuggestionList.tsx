import type { SearchStatus, Suggestion } from '../../hooks/useSuggestions.ts';
import { FOCUS, RAISED, TEXT_SUBTLE } from '../ui.ts';

interface SuggestionListProps {
  suggestions: Suggestion[];
  activeIndex: number;
  onChoose: (suggestion: Suggestion) => void;
}

interface OptionProps {
  suggestion: Suggestion;
  index: number;
  isActive: boolean;
  onChoose: (suggestion: Suggestion) => void;
}

const POPUP = `absolute top-full left-0 right-0 mt-2 bg-white/95 backdrop-blur-2xl ${RAISED} overflow-hidden z-50`;
const OPTION = `w-full min-h-11 text-left px-4 py-2.5 flex items-center justify-between gap-3 text-sm ${FOCUS}`;
const ACTIVE_COLORS = 'bg-emerald-50 text-emerald-800';
const IDLE_COLORS = 'hover:bg-zinc-100/80';

/* A real button works with both keyboard and mouse. The lint rules reject role="option" on an li. */
function Option({ suggestion, index, isActive, onChoose }: OptionProps) {
  return (
    <button
      id={`location-option-${index}`}
      type="button"
      role="option"
      aria-selected={isActive}
      onClick={() => onChoose(suggestion)}
      className={`${OPTION} ${isActive ? ACTIVE_COLORS : IDLE_COLORS}`}
    >
      <span className="font-medium text-zinc-800">{suggestion.name}</span>
      {suggestion.country && <span className={`${TEXT_SUBTLE} text-sm`}>{suggestion.country}</span>}
    </button>
  );
}

export function SuggestionList({ suggestions, activeIndex, onChoose }: SuggestionListProps) {
  return (
    <div id="location-suggestions" role="listbox" aria-label="City suggestions" className={`${POPUP} py-1`}>
      {suggestions.map((suggestion, index) => (
        <Option
          key={suggestion.id}
          suggestion={suggestion}
          index={index}
          isActive={index === activeIndex}
          onChoose={onChoose}
        />
      ))}
    </div>
  );
}

/** Says why there is no list: the search broke (alert) or nothing matched (status). */
export function SearchNotice({ status }: { status: SearchStatus }) {
  if (status === 'failed') {
    return (
      <p role="alert" className={`${POPUP} px-4 py-3 text-sm text-red-800`}>
        Search is unavailable right now. Try again in a moment.
      </p>
    );
  }
  if (status === 'empty') {
    return (
      <p role="status" className={`${POPUP} px-4 py-3 text-sm text-zinc-700`}>
        No cities found
      </p>
    );
  }
  return null;
}
