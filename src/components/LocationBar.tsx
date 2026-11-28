import React, { useEffect, useRef, useState } from 'react';
import { Search, Compass, Loader2 } from 'lucide-react';
import type { Place } from '../types';
import { FOCUS } from './ui';

interface Suggestion extends Place {
  id: string;
  country?: string;
}

const MIN_QUERY = 2;
const MAX_SUGGESTIONS = 5;
const SEARCH_DEBOUNCE_MS = 200;
const GPS_TIMEOUT_MS = 6000;
const FALLBACK_PLACE: Place = { name: 'New Delhi', lat: 28.6139, lon: 77.209 };

interface LocationBarProps {
  currentLocationName: string;
  onSelectLocation: (place: Place) => void;
}

async function resolveByIp(): Promise<Place> {
  try {
    const res = await fetch('/api/location/resolve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'ip' }),
    });
    const loc = res.ok ? (await res.json())?.location : null;
    if (loc) return { name: loc.name, lat: loc.lat, lon: loc.lon };
  } catch {
    return FALLBACK_PLACE;
  }
  return FALLBACK_PLACE;
}

export const LocationBar: React.FC<LocationBarProps> = ({ currentLocationName, onSelectLocation }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Suggestion[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  const suggestions = query.trim().length < MIN_QUERY ? [] : results;

  useEffect(() => {
    if (query.trim().length < MIN_QUERY) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/location/search?q=${encodeURIComponent(query)}`, { signal: controller.signal });
        if (!res.ok) return;
        const data = await res.json();
        const items: Suggestion[] = (data.results ?? []).map((r: Suggestion & { lat: number; lon: number }) => ({ ...r }));
        setResults(items.slice(0, MAX_SUGGESTIONS));
      } catch {
        setResults([]);
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, []);

  const choose = (s: Suggestion) => {
    onSelectLocation({ name: s.name, lat: s.lat, lon: s.lon });
    setQuery('');
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') return setIsOpen(false);
    if (!isOpen || suggestions.length === 0) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActiveIndex((i) => (i + step + suggestions.length) % suggestions.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(suggestions[Math.max(activeIndex, 0)]);
    }
  };

  const useMyLocation = async () => {
    setIsLocating(true);
    const place = await new Promise<Place>((resolve) => {
      if (!navigator.geolocation) return resolve(resolveByIp());
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ name: 'My GPS Location', lat: pos.coords.latitude, lon: pos.coords.longitude }),
        () => resolve(resolveByIp()),
        { timeout: GPS_TIMEOUT_MS },
      );
    });
    onSelectLocation(place);
    setIsLocating(false);
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-md mx-auto z-40">
      <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/85 dark:bg-zinc-900/85 backdrop-blur-xl border border-black/[0.08] dark:border-white/[0.1] shadow-sm focus-within:ring-2 focus-within:ring-emerald-500">
        <Search className="w-4 h-4 text-zinc-600 dark:text-zinc-400 shrink-0 ml-1" />
        <input
          type="text"
          role="combobox"
          aria-label={`Search for a city. Showing ${currentLocationName}`}
          aria-expanded={isOpen && suggestions.length > 0}
          aria-autocomplete="list"
          aria-controls="location-suggestions"
          aria-activedescendant={isOpen && activeIndex >= 0 ? `location-option-${activeIndex}` : undefined}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
            setActiveIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          onFocus={() => setIsOpen(true)}
          placeholder={currentLocationName}
          className="w-full bg-transparent border-none outline-none text-sm text-zinc-800 dark:text-zinc-100 placeholder:text-zinc-600 dark:placeholder:text-zinc-400 py-1"
        />
        <button
          type="button"
          onClick={useMyLocation}
          aria-label="Use my current location"
          title="Use my current location"
          className={`p-1.5 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 transition-colors shrink-0 ${FOCUS}`}
        >
          {isLocating ? <Loader2 className="w-4 h-4 animate-spin text-emerald-600" /> : <Compass className="w-4 h-4" />}
        </button>
      </div>

      {isOpen && suggestions.length > 0 && (
        <div
          id="location-suggestions"
          role="listbox"
          aria-label="City suggestions"
          className="absolute top-full left-0 right-0 mt-2 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-2xl rounded-2xl border border-black/[0.08] dark:border-white/[0.1] shadow-xl overflow-hidden py-1 z-50"
        >
          {suggestions.map((s, i) => (
            <button
              key={s.id}
              id={`location-option-${i}`}
              type="button"
              role="option"
              aria-selected={i === activeIndex}
              onClick={() => choose(s)}
              className={`w-full text-left px-4 py-2.5 flex items-center justify-between text-xs ${FOCUS} ${
                i === activeIndex ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300' : 'hover:bg-zinc-100/80 dark:hover:bg-zinc-800/80'
              }`}
            >
              <span className="font-medium text-zinc-800 dark:text-zinc-200">{s.name}</span>
              {s.country && <span className="text-zinc-600 dark:text-zinc-400 text-[11px]">{s.country}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
