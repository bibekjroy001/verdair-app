import { useCallback, useRef, useState, type KeyboardEvent } from 'react';
import type { Place } from '../../shared/types.ts';
import { useOutsideClick } from './useOutsideClick.ts';
import { useSuggestions, type Suggestion } from './useSuggestions.ts';

function useComboboxState() {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const close = useCallback(() => setIsOpen(false), []);
  const open = useCallback(() => setIsOpen(true), []);
  const typeQuery = (value: string) => {
    setQuery(value);
    setIsOpen(true);
    setActiveIndex(-1);
  };
  const reset = () => {
    setQuery('');
    setIsOpen(false);
    setActiveIndex(-1);
  };
  return { query, isOpen, activeIndex, setActiveIndex, close, open, typeQuery, reset };
}

interface KeyContext {
  isOpen: boolean;
  /** Only suggestions for the text now in the box, so Enter never picks an old one. */
  suggestions: Suggestion[];
  activeIndex: number;
  close: () => void;
  choose: (suggestion: Suggestion) => void;
  setActiveIndex: (update: (index: number) => number) => void;
}

function handleKey(event: KeyboardEvent, context: KeyContext) {
  const { suggestions } = context;
  if (event.key === 'Escape') return context.close();
  if (!context.isOpen || suggestions.length === 0) return;
  if (event.key === 'Enter') {
    event.preventDefault();
    return context.choose(suggestions[Math.max(context.activeIndex, 0)]);
  }
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  event.preventDefault();
  const step = event.key === 'ArrowDown' ? 1 : -1;
  // Wrap around at both ends of the list.
  context.setActiveIndex((index) => (index + step + suggestions.length) % suggestions.length);
}

/** Query text, open state and arrow-key navigation for the city search combobox. */
export function useLocationCombobox(onSelect: (place: Place) => void) {
  const state = useComboboxState();
  const containerRef = useRef<HTMLDivElement>(null);
  const { items: suggestions, status } = useSuggestions(state.query);
  useOutsideClick(containerRef, state.close);

  const choose = (suggestion: Suggestion) => {
    onSelect({ name: suggestion.name, lat: suggestion.lat, lon: suggestion.lon });
    state.reset();
  };
  const onKeyDown = (event: KeyboardEvent) => handleKey(event, { ...state, suggestions, choose });

  return { ...state, onChange: state.typeQuery, suggestions, status, containerRef, choose, onKeyDown };
}

export type Combobox = ReturnType<typeof useLocationCombobox>;
