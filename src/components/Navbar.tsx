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

  // Weather.com Style Search Popover State
  const [isSearchPopoverOpen, setIsSearchPopoverOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<LocationPreset[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isLocatingDevice, setIsLocatingDevice] = useState(false);
  const searchPopoverRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Debounced geocoding search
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

  // Click outside listener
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
      {/* Weather.com Top Header Bar */}
      <header className="sticky top-0 z-40 w-full bg-white dark:bg-zinc-950 border-b border-slate-200 dark:border-zinc-800/80 shadow-xs transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          {/* Left Cluster: Weather Channel Style Blue Square Brand + Name */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="h-9 w-9 rounded-md bg-[#1B4DE4] flex items-center justify-center text-white shadow-xs">
              <Wind className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold tracking-tight text-base text-slate-900 dark:text-zinc-100">
                  AeroGuard
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-blue-50 dark:bg-zinc-900 text-[#1B4DE4] dark:text-blue-400 border border-blue-200 dark:border-zinc-800">
                  Air & Smog
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 hidden sm:block">
                Atmospheric boundary layer & clinical bio-dosimetry
              </p>
            </div>
          </div>

          {/* Center Cluster: Weather.com Location Selector Pill */}
          <div ref={searchPopoverRef} className="relative flex-1 max-w-md mx-2">
            <button
              onClick={() => {
                setIsSearchPopoverOpen(!isSearchPopoverOpen);
                setTimeout(() => searchInputRef.current?.focus(), 100);
              }}
              className="w-full flex items-center justify-between px-3.5 py-2 bg-[#1E293B] hover:bg-[#0F172A] text-white rounded-full text-xs font-medium shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <div className="flex items-center gap-2 truncate">
                <Navigation className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span className="truncate">{currentLocation.name}</span>
                <span className="text-slate-400 text-[11px] hidden sm:inline">({currentLocation.country})</span>
              </div>
              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${isSearchPopoverOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* Weather.com Location Search Popover */}
            {isSearchPopoverOpen && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-xl overflow-hidden z-50 p-3">
                {/* Search Input Box */}
                <div className="relative flex items-center mb-3">
                  <Search className="absolute left-3 w-4 h-4 text-slate-400 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    placeholder="Search city, town, or PIN code (e.g. 110001, Patna, London)..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-9 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-full text-xs font-medium text-slate-900 dark:text-zinc-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1B4DE4] transition-all"
                  />
                  {isSearching && (
                    <Loader2 className="absolute right-3 w-4 h-4 text-slate-400 animate-spin" />
                  )}
                </div>

                {/* GPS Current Location Option */}
                <button
                  onClick={handleDeviceLocation}
                  disabled={isLocatingDevice}
                  className="w-full mb-2 p-2.5 bg-blue-50 dark:bg-zinc-800/80 hover:bg-blue-100 dark:hover:bg-zinc-800 text-[#1B4DE4] dark:text-blue-400 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <Navigation className="w-4 h-4" />
                    <span>Use my current GPS location</span>
                  </div>
                  {isLocatingDevice && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                </button>

                {/* Results List */}
                {searchResults.length > 0 ? (
                  <div className="space-y-1 max-h-56 overflow-y-auto">
                    <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-2 py-1">
                      Search results
                    </div>
                    {searchResults.map((loc) => (
                      <button
                        key={loc.id}
                        onClick={() => {
                          onSelectLocation(loc);
                          setIsSearchPopoverOpen(false);
                          setSearchQuery('');
                        }}
                        className="w-full text-left px-3 py-2 text-xs rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 flex items-center justify-between text-slate-800 dark:text-zinc-200 transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="font-semibold text-slate-900 dark:text-zinc-100">{loc.name}</span>
                          <span className="text-slate-500 text-[11px]">({loc.country})</span>
                        </div>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {loc.latitude.toFixed(2)}°, {loc.longitude.toFixed(2)}°
                        </span>
                      </button>
                    ))}
                  </div>
                ) : searchQuery.trim().length >= 2 ? (
                  <div className="py-4 text-center text-xs text-slate-500">
                    No locations found for &quot;{searchQuery}&quot;. Try city name or PIN code.
                  </div>
                ) : (
                  <div>
                    <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-2 py-1 mb-1">
                      Major Metros
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {PRESET_LOCATIONS.map((loc) => (
                        <button
                          key={loc.id}
                          onClick={() => {
                            onSelectLocation(loc);
                            setIsSearchPopoverOpen(false);
                          }}
                          className="text-left px-2.5 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-zinc-950 hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-800 dark:text-zinc-200 font-medium transition-colors flex items-center justify-between"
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

          {/* Right Cluster: Refresh, AI Settings, Theme Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Live Indicator */}
            <div
              className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-medium border ${
                isLiveOrCached === 'live'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-100 dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400'
              }`}
            >
              <Radio className="w-3 h-3 text-emerald-500" />
              <span>{isLiveOrCached === 'live' ? 'Live Telemetry' : 'Cached'}</span>
            </div>

            {/* Refresh Button */}
            <button
              onClick={onRefresh}
              disabled={isRefreshing}
              aria-label="Refresh telemetry"
              title="Refresh telemetry"
              className="p-2 rounded-full bg-slate-100 dark:bg-zinc-900 hover:bg-slate-200 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-blue-600' : ''}`} />
            </button>

            {/* AI Engine Button */}
            <button
              onClick={openKeyModal}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 dark:bg-zinc-900 hover:bg-slate-200 dark:hover:bg-zinc-800 text-xs font-semibold text-slate-800 dark:text-zinc-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <Key className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span className="hidden sm:inline">AI Engine</span>
            </button>

            {/* Theme Toggle Button */}
            <button
              onClick={onToggleDarkMode}
              className="p-2 rounded-full bg-slate-100 dark:bg-zinc-900 hover:bg-slate-200 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              aria-label="Toggle bright / dark mode"
              title={isDarkMode ? 'Switch to Bright Mode' : 'Switch to Dark Mode'}
            >
              {isDarkMode ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>
          </div>
        </div>
      </header>

      {/* AI Key Configuration Modal */}
      {showKeyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 shadow-2xl relative text-slate-900 dark:text-zinc-100">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-blue-600 dark:text-emerald-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-zinc-100">
                  AI Model Configuration
                </h3>
              </div>
              <button
                onClick={() => setShowKeyModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 text-sm focus:outline-none"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-zinc-400 mb-4 leading-relaxed">
              AeroGuard AI supports Google Gemini 2.5 Flash and Claude 3.5 Sonnet, with an automatic zero-quota offline clinical engine.
            </p>

            <form onSubmit={handleSaveKeys} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
                  Active Reasoning Engine
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setProviderInput('gemini')}
                    className={`py-1.5 px-2 rounded-lg text-xs font-semibold border text-center transition-colors ${
                      providerInput === 'gemini'
                        ? 'bg-blue-50 border-blue-500 text-blue-700 dark:bg-zinc-800 dark:text-blue-400'
                        : 'bg-slate-50 dark:bg-zinc-950 border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    Google Gemini
                  </button>
                  <button
                    type="button"
                    onClick={() => setProviderInput('claude')}
                    className={`py-1.5 px-2 rounded-lg text-xs font-semibold border text-center transition-colors ${
                      providerInput === 'claude'
                        ? 'bg-blue-50 border-blue-500 text-blue-700 dark:bg-zinc-800 dark:text-blue-400'
                        : 'bg-slate-50 dark:bg-zinc-950 border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    Claude 3.5
                  </button>
                  <button
                    type="button"
                    onClick={() => setProviderInput('offline')}
                    className={`py-1.5 px-2 rounded-lg text-xs font-semibold border text-center transition-colors ${
                      providerInput === 'offline'
                        ? 'bg-blue-50 border-blue-500 text-blue-700 dark:bg-zinc-800 dark:text-blue-400'
                        : 'bg-slate-50 dark:bg-zinc-950 border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    Offline Math
                  </button>
                </div>
              </div>

              {providerInput === 'gemini' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                    Google Gemini API Key
                  </label>
                  <input
                    type="password"
                    placeholder="AIzaSy..."
                    value={geminiKeyInput}
                    onChange={(e) => setGeminiKeyInput(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-lg text-xs font-mono text-slate-900 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    Free from{' '}
                    <a href="https://aistudio.google.com/" target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">
                      Google AI Studio
                    </a>
                  </span>
                </div>
              )}

              {providerInput === 'claude' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                    Anthropic Claude API Key
                  </label>
                  <input
                    type="password"
                    placeholder="sk-ant-..."
                    value={claudeKeyInput}
                    onChange={(e) => setClaudeKeyInput(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-lg text-xs font-mono text-slate-900 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              {providerInput === 'offline' && (
                <div className="p-3 bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-lg text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                  Deterministic mode active. Uses CPCB piecewise calculation and planetary boundary layer inversion formulas without external API calls.
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowKeyModal(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-800 dark:text-zinc-400 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#1B4DE4] hover:bg-blue-600 text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 shadow-xs"
                >
                  {keySavedMessage ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Saved</span>
                    </>
                  ) : (
                    <span>Save settings</span>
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
