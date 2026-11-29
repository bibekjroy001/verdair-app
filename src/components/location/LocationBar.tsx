import { Compass, Loader2, Search } from 'lucide-react';
import type { Place } from '../../../shared/types.ts';
import { useLocate } from '../../hooks/useLocate.ts';
import { useLocationCombobox, type Combobox } from '../../hooks/useLocationCombobox.ts';
import { FOCUS, SOFT_BORDER, TEXT_SUBTLE, TOUCH } from '../ui.ts';
import { SearchNotice, SuggestionList } from './SuggestionList.tsx';

interface LocationBarProps {
  currentLocationName: string;
  onSelectLocation: (place: Place) => void;
}

const BAR = `flex items-center gap-2 pl-3 pr-1 rounded-full bg-white/85 backdrop-blur-xl ${SOFT_BORDER} shadow-sm focus-within:ring-2 focus-within:ring-emerald-500`;
const INPUT_STYLE =
  'w-full min-h-11 bg-transparent border-none outline-none text-sm text-zinc-800 placeholder:text-zinc-600';
const LOCATE_BUTTON = `${TOUCH} flex items-center justify-center rounded-full hover:bg-zinc-100 text-zinc-600 transition-colors shrink-0 ${FOCUS}`;

function LocateButton({ isLocating, onClick }: { isLocating: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-busy={isLocating}
      aria-label="Use my current location"
      title="Use my current location"
      className={LOCATE_BUTTON}
    >
      {isLocating ? (
        <Loader2 aria-hidden="true" className="w-4 h-4 motion-safe:animate-spin text-emerald-600" />
      ) : (
        <Compass aria-hidden="true" className="w-4 h-4" />
      )}
    </button>
  );
}

function SearchInput({ box, isListOpen, placeholder }: { box: Combobox; isListOpen: boolean; placeholder: string }) {
  const hasActiveOption = box.isOpen && box.activeIndex >= 0;

  return (
    <input
      type="text"
      role="combobox"
      aria-label={`Search for a city. Showing ${placeholder}`}
      aria-expanded={isListOpen}
      aria-autocomplete="list"
      aria-controls="location-suggestions"
      aria-activedescendant={hasActiveOption ? `location-option-${box.activeIndex}` : undefined}
      value={box.query}
      onChange={(event) => box.onChange(event.target.value)}
      onKeyDown={box.onKeyDown}
      onFocus={box.open}
      placeholder={placeholder}
      className={INPUT_STYLE}
    />
  );
}

export function LocationBar({ currentLocationName, onSelectLocation }: LocationBarProps) {
  const box = useLocationCombobox(onSelectLocation);
  const { isLocating, locateMe } = useLocate(onSelectLocation);
  const isListOpen = box.isOpen && box.suggestions.length > 0;

  return (
    <div ref={box.containerRef} className="relative w-full max-w-md mx-auto z-40">
      <div className={BAR}>
        <Search aria-hidden="true" className={`w-4 h-4 ${TEXT_SUBTLE} shrink-0`} />
        <SearchInput box={box} isListOpen={isListOpen} placeholder={currentLocationName} />
        <LocateButton isLocating={isLocating} onClick={locateMe} />
      </div>
      {isListOpen && (
        <SuggestionList suggestions={box.suggestions} activeIndex={box.activeIndex} onChoose={box.choose} />
      )}
      {box.isOpen && <SearchNotice status={box.status} />}
    </div>
  );
}
