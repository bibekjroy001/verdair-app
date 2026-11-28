import React, { useState, useEffect, useRef } from 'react';
import { Search, Compass, Loader2 } from 'lucide-react';

export interface LocationItem {
  id: string;
  name: string;
  country?: string;
  lat: number;
  lon: number;
}

const PRESET_LOCATIONS: LocationItem[] = [
  { id: 'delhi', name: 'New Delhi', country: 'India', lat: 28.6139, lon: 77.2090 },
  { id: 'honolulu', name: 'Honolulu', country: 'United States', lat: 21.3069, lon: -157.8583 },
  { id: 'london', name: 'London', country: 'United Kingdom', lat: 51.5074, lon: -0.1278 },
  { id: 'saltlakecity', name: 'Salt Lake City', country: 'United States', lat: 40.7608, lon: -111.8910 },
  { id: 'beijing', name: 'Beijing', country: 'China', lat: 39.9042, lon: 116.4074 },
];

interface LocationBarProps {
  currentLocationName: string;
  onSelectLocation: (loc: { name: string; lat: number; lon: number }) => void;
}

export const LocationBar: React.FC<LocationBarProps> = ({
  currentLocationName,
  onSelectLocation,
}) => {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<LocationItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLocatingGps, setIsLocatingGps] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!query.trim() || query.length < 2) {
      setSuggestions([]);
      return;
    }
    const qLower = query.toLowerCase();
    // Fast instant filter against verified presets
    const localMatches = PRESET_LOCATIONS.filter(
      (p) => p.name.toLowerCase().includes(qLower) || (p.country && p.country.toLowerCase().includes(qLower))
    );

    // Abort the in-flight request when the query changes so a stale response
    // cannot overwrite suggestions for the newer query.
    const controller = new AbortController();

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/location/search?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          const items: LocationItem[] = data.results || [];
          // Deduplicate
          const seen = new Set<string>();
          const combined = [...localMatches, ...items].filter((item) => {
            const k = `${item.lat.toFixed(1)}:${item.lon.toFixed(1)}`;
            if (seen.has(k)) return false;
            seen.add(k);
            return true;
          });
          if (controller.signal.aborted) return;
          setSuggestions(combined.slice(0, 5));
          return;
        }
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return;
        // Fallback to local
      }
      if (controller.signal.aborted) return;
      setSuggestions(localMatches);
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  // Click outside to close
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = activeIndex >= 0 ? suggestions[activeIndex] : suggestions[0];
      if (target) {
        onSelectLocation({ name: target.name, lat: target.lat, lon: target.lon });
        setQuery('');
        setIsOpen(false);
        setActiveIndex(-1);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const handleGpsClick = () => {
    setIsLocatingGps(true);
    if (!navigator.geolocation) {
      resolveByIp();
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocatingGps(false);
        onSelectLocation({
          name: 'My GPS Location',
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        });
      },
      () => {
        resolveByIp();
      },
      { timeout: 6000 }
    );
  };

  const resolveByIp = async () => {
    try {
      const res = await fetch('/api/location/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'ip' }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.location) {
          onSelectLocation({
            name: data.location.name,
            lat: data.location.lat,
            lon: data.location.lon,
          });
          return;
        }
      }
    } catch {
      // Fallback to New Delhi default
    } finally {
      setIsLocatingGps(false);
    }
    onSelectLocation({ name: 'New Delhi', lat: 28.6139, lon: 77.2090 });
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-md mx-auto z-40">
      <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/85 dark:bg-zinc-900/85 backdrop-blur-xl border border-black/[0.08] dark:border-white/[0.1] shadow-sm transition-all focus-within:ring-2 focus-within:ring-emerald-500">
        <Search className="w-4 h-4 text-zinc-600 dark:text-zinc-400 shrink-0 ml-1" />
        <input
          type="text"
          role="combobox"
          aria-label={`Search for a city. Showing ${currentLocationName}`}
          aria-expanded={isOpen && suggestions.length > 0}
          aria-autocomplete="list"
          aria-controls="location-suggestions"
          aria-activedescendant={
            isOpen && activeIndex >= 0 && activeIndex < suggestions.length
              ? `location-option-${activeIndex}`
              : undefined
          }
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
          onClick={handleGpsClick}
          aria-label="Use my current location"
          title="Use my current location"
          className="p-1.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 transition-colors shrink-0"
        >
          {isLocatingGps ? (
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
          ) : (
            <Compass className="w-4 h-4" />
          )}
        </button>
      </div>


      {/* Dropdown Suggestions */}
      {isOpen && suggestions.length > 0 && (
        <div
          id="location-suggestions"
          role="listbox"
          aria-label="City suggestions"
          className="absolute top-full left-0 right-0 mt-2 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-2xl rounded-2xl border border-black/[0.08] dark:border-white/[0.1] shadow-xl overflow-hidden py-1 z-50"
        >
          {suggestions.map((loc, idx) => (
            <button
              key={loc.id}
              id={`location-option-${idx}`}
              type="button"
              role="option"
              aria-selected={idx === activeIndex}
              onClick={() => {
                onSelectLocation({ name: loc.name, lat: loc.lat, lon: loc.lon });
                setQuery('');
                setIsOpen(false);
                setActiveIndex(-1);
              }}
              className={`w-full text-left px-4 py-2.5 transition-colors flex items-center justify-between text-xs focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                idx === activeIndex
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                  : 'hover:bg-zinc-100/80 dark:hover:bg-zinc-800/80'
              }`}
            >
              <div className="font-medium text-zinc-800 dark:text-zinc-200">{loc.name}</div>
              {loc.country && <div className="text-zinc-600 dark:text-zinc-400 text-[11px]">{loc.country}</div>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
