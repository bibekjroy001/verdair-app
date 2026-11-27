import React, { useState, useEffect, useRef } from 'react';
import { Wind, MapPin, Key, ShieldCheck, Sun, Moon, Radio, RefreshCw, Search, Navigation, Check, Loader2, ChevronDown } from 'lucide-react';
import { PRESET_LOCATIONS, searchLocationsWorldwide, createDeviceCoordsLocation } from '../services/openMeteoService';
import type { LocationPreset } from '../services/openMeteoService';
import { getStoredApiKeys, saveApiKeys } from '../services/aiService';

interface NavbarProps {
  currentLocation: LocationPreset;
  onSelectLocation: (preset: LocationPreset) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  isLiveOrCached: 'live' | 'cached' | 'fallback';
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentLocation,
  onSelectLocation,
  onRefresh,
  isRefreshing,
  isLiveOrCached,
  isDarkMode,
  onToggleDarkMode,
}) => {
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [claudeKeyInput, setClaudeKeyInput] = useState('');
  const [providerInput, setProviderInput] = useState<'gemini' | 'claude' | 'offline'>('offline');
  const [keySavedMessage, setKeySavedMessage] = useState(false);

  const [isSearchPopoverOpen, setIsSearchPopoverOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<LocationPreset[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isLocatingDevice, setIsLocatingDevice] = useState(false);
  const searchPopoverRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!searchQuery.trim() || searchQuery.trim().length < 2) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      const results = await searchLocationsWorldwide(searchQuery);
      setSearchResults(results);
      setIsSearching(false);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchPopoverRef.current && !searchPopoverRef.current.contains(e.target as Node)) {
        setIsSearchPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleDeviceLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    setIsLocatingDevice(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocatingDevice(false);
        const loc = createDeviceCoordsLocation(pos.coords.latitude, pos.coords.longitude, 'My GPS Location');
        onSelectLocation(loc);
        setIsSearchPopoverOpen(false);
        setSearchQuery('');
      },
      (err) => {
        setIsLocatingDevice(false);
        alert(`Location permission denied: ${err.message}`);
      },
      { timeout: 8000 }
    );
  };

  const openKeyModal = () => {
    const keys = getStoredApiKeys();
    setGeminiKeyInput(keys.geminiKey);
    setClaudeKeyInput(keys.claudeKey);
    setProviderInput(keys.activeProvider);
    setKeySavedMessage(false);
    setShowKeyModal(true);
  };

  const handleSaveKeys = (e: React.FormEvent) => {
    e.preventDefault();
    saveApiKeys(geminiKeyInput.trim(), claudeKeyInput.trim(), providerInput);
    setKeySavedMessage(true);
    setTimeout(() => {
      setShowKeyModal(false);
      setKeySavedMessage(false);
    }, 800);
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full backdrop-blur-xl bg-white/80 dark:bg-black/80 border-b border-black/[0.06] dark:border-white/[0.08] transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3">
          {/* Brand Mark */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="h-8 w-8 rounded-xl bg-slate-900 dark:bg-white flex items-center justify-center text-white dark:text-zinc-950 shadow-xs">
              <Wind className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-semibold tracking-tight text-sm sm:text-base text-slate-900 dark:text-white">
                  AeroGuard
                </span>
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400">
                  AI
                </span>
              </div>
            </div>
          </div>

          {/* Location Selector Pill */}
          <div ref={searchPopoverRef} className="relative flex-1 max-w-sm mx-2">
            <button
              type="button"
              onClick={() => {
                setIsSearchPopoverOpen(!isSearchPopoverOpen);
                setTimeout(() => searchInputRef.current?.focus(), 100);
              }}
              className="w-full flex items-center justify-between px-3.5 py-1.5 backdrop-blur-xl bg-black/[0.04] dark:bg-white/[0.08] hover:bg-black/[0.07] dark:hover:bg-white/[0.12] border border-black/[0.05] dark:border-white/[0.08] rounded-full text-xs font-medium text-slate-800 dark:text-zinc-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <div className="flex items-center gap-2 truncate">
                <Navigation className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                <span className="truncate">{currentLocation.name}</span>
                <span className="text-slate-400 dark:text-zinc-500 text-[11px] hidden sm:inline">· {currentLocation.country}</span>
              </div>
              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${isSearchPopoverOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* Apple Spotlight Search Popover */}
            {isSearchPopoverOpen && (
              <div className="absolute top-full left-0 right-0 mt-2 backdrop-blur-2xl bg-white/95 dark:bg-zinc-900/95 border border-black/[0.08] dark:border-white/[0.1] rounded-2xl shadow-2xl overflow-hidden z-50 p-3">
                <div className="relative flex items-center mb-2.5">
                  <Search className="absolute left-3 w-4 h-4 text-slate-400 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    placeholder="Search city, town, or PIN code..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-9 py-2 bg-black/[0.04] dark:bg-white/[0.06] border border-transparent focus:border-blue-500/40 rounded-xl text-xs font-medium text-slate-900 dark:text-zinc-100 placeholder-slate-400 focus:outline-none transition-all"
                  />
                  {isSearching && (
                    <Loader2 className="absolute right-3 w-3.5 h-3.5 text-slate-400 animate-spin" />
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleDeviceLocation}
                  disabled={isLocatingDevice}
                  className="w-full mb-2 p-2 bg-blue-500/10 hover:bg-blue-500/15 text-blue-600 dark:text-blue-400 rounded-xl text-xs font-medium flex items-center justify-between transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <Navigation className="w-3.5 h-3.5" />
                    <span>Current GPS Location</span>
                  </div>
                  {isLocatingDevice && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                </button>

                {searchResults.length > 0 ? (
                  <div className="space-y-1 max-h-56 overflow-y-auto">
                    {searchResults.map((loc) => (
                      <button
                        key={loc.id}
                        type="button"
                        onClick={() => {
                          onSelectLocation(loc);
                          setIsSearchPopoverOpen(false);
                          setSearchQuery('');
                        }}
                        className="w-full text-left px-3 py-2 text-xs rounded-xl hover:bg-black/[0.05] dark:hover:bg-white/[0.08] flex items-center justify-between text-slate-800 dark:text-zinc-200 transition-colors"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="font-medium text-slate-900 dark:text-zinc-100">{loc.name}</span>
                          <span className="text-slate-400 text-[11px] truncate">{loc.country}</span>
                        </div>
                        <span className="text-[10px] text-slate-400 font-mono shrink-0 ml-2">
                          {loc.latitude.toFixed(2)}°, {loc.longitude.toFixed(2)}°
                        </span>
                      </button>
                    ))}
                  </div>
                ) : searchQuery.trim().length >= 2 ? (
                  <div className="py-4 text-center text-xs text-slate-400">
                    No matching locations found.
                  </div>
                ) : (
                  <div>
                    <div className="text-[10px] font-semibold text-slate-400 dark:text-zinc-500 uppercase tracking-wider px-2 py-1 mb-1">
                      Major Metros
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {PRESET_LOCATIONS.map((loc) => (
                        <button
                          key={loc.id}
                          type="button"
                          onClick={() => {
                            onSelectLocation(loc);
                            setIsSearchPopoverOpen(false);
                          }}
                          className="text-left px-2.5 py-1.5 rounded-lg text-xs hover:bg-black/[0.05] dark:hover:bg-white/[0.08] text-slate-800 dark:text-zinc-200 font-medium transition-colors flex items-center justify-between"
                        >
                          <span className="truncate">{loc.name}</span>
                          <span className="text-[10px] text-slate-400 ml-1">{loc.country}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Action Utilities */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div
              className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border ${
                isLiveOrCached === 'live'
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                  : 'bg-black/[0.04] dark:bg-white/[0.06] border-black/[0.05] dark:border-white/[0.07] text-slate-600 dark:text-zinc-400'
              }`}
            >
              <Radio className="w-3 h-3 text-emerald-500 animate-pulse" />
              <span>{isLiveOrCached === 'live' ? 'Live Telemetry' : 'Cached'}</span>
            </div>

            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              aria-label="Refresh telemetry"
              className="p-2 rounded-full hover:bg-black/[0.05] dark:hover:bg-white/[0.08] text-slate-700 dark:text-zinc-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-blue-500' : ''}`} />
            </button>

            <button
              type="button"
              onClick={openKeyModal}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-full hover:bg-black/[0.05] dark:hover:bg-white/[0.08] text-xs font-medium text-slate-800 dark:text-zinc-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <Key className="w-3.5 h-3.5 text-blue-500" />
              <span className="hidden md:inline">AI Engine</span>
            </button>

            <button
              type="button"
              onClick={onToggleDarkMode}
              className="p-2 rounded-full hover:bg-black/[0.05] dark:hover:bg-white/[0.08] text-slate-700 dark:text-zinc-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              aria-label="Toggle dark mode"
            >
              {isDarkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-slate-700" />}
            </button>
          </div>
        </div>
      </header>

      {/* AI Key Configuration Modal (Apple Sheet Style) */}
      {showKeyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-md">
          <div className="w-full max-w-md backdrop-blur-2xl bg-white/95 dark:bg-zinc-900/95 border border-black/[0.08] dark:border-white/[0.1] rounded-3xl p-6 shadow-2xl relative text-slate-900 dark:text-zinc-100">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-blue-500" />
                <h3 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                  AI Model Configuration
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowKeyModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 text-xs p-1 rounded-full"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-zinc-400 mb-4 leading-relaxed">
              Select between Google Gemini 2.5 Flash, Claude 3.5 Sonnet, or the local zero-quota clinical engine.
            </p>

            <form onSubmit={handleSaveKeys} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
                  Reasoning Engine
                </label>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.06]">
                  {(['gemini', 'claude', 'offline'] as const).map((prov) => (
                    <button
                      key={prov}
                      type="button"
                      onClick={() => setProviderInput(prov)}
                      className={`py-1.5 px-2 rounded-lg text-xs font-medium transition-all text-center ${
                        providerInput === prov
                          ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {prov === 'gemini' ? 'Gemini' : prov === 'claude' ? 'Claude' : 'Offline'}
                    </button>
                  ))}
                </div>
              </div>

              {providerInput === 'gemini' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                    Gemini API Key
                  </label>
                  <input
                    type="password"
                    placeholder="AIzaSy..."
                    value={geminiKeyInput}
                    onChange={(e) => setGeminiKeyInput(e.target.value)}
                    className="w-full px-3 py-2 bg-black/[0.04] dark:bg-white/[0.06] border border-transparent focus:border-blue-500/40 rounded-xl text-xs font-mono text-slate-900 dark:text-zinc-200 focus:outline-none"
                  />
                </div>
              )}

              {providerInput === 'claude' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                    Claude API Key
                  </label>
                  <input
                    type="password"
                    placeholder="sk-ant-..."
                    value={claudeKeyInput}
                    onChange={(e) => setClaudeKeyInput(e.target.value)}
                    className="w-full px-3 py-2 bg-black/[0.04] dark:bg-white/[0.06] border border-transparent focus:border-blue-500/40 rounded-xl text-xs font-mono text-slate-900 dark:text-zinc-200 focus:outline-none"
                  />
                </div>
              )}

              {providerInput === 'offline' && (
                <div className="p-3 bg-black/[0.03] dark:bg-white/[0.04] rounded-xl text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                  Deterministic mode active. Utilizes CPCB piecewise algorithms and boundary layer physics with zero cloud dependencies.
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setShowKeyModal(false)}
                  className="px-3 py-1.5 text-xs text-slate-500 hover:text-slate-800 dark:text-zinc-400 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium rounded-full transition-colors flex items-center gap-1.5 shadow-xs"
                >
                  {keySavedMessage ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Saved</span>
                    </>
                  ) : (
                    <span>Save</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
