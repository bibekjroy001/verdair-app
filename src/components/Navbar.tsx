import React, { useState, useEffect, useRef } from 'react';
import { Wind, MapPin, Key, ShieldCheck, Sun, Moon, Radio, RefreshCw, Search, Navigation, Check, Loader2 } from 'lucide-react';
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

  // Worldwide Search & Geocoding State
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<LocationPreset[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isLocatingDevice, setIsLocatingDevice] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  // Debounced search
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
      setIsSearchOpen(true);
    }, 350);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsSearchOpen(false);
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
        setIsSearchOpen(false);
        setSearchQuery('');
      },
      (err) => {
        setIsLocatingDevice(false);
        alert(`Location permission denied or unavailable: ${err.message}`);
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
      <header className="sticky top-0 z-40 w-full backdrop-blur-md bg-zinc-950/90 border-b border-zinc-800/80 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Logo & Brand */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="h-9 w-9 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-emerald-400">
              <Wind className="w-5 h-5 stroke-[1.75]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold tracking-tight text-base text-zinc-100">
                  AeroGuard AI
                </span>
                <span className="hidden sm:inline-flex px-2 py-0.5 text-xs text-zinc-400 rounded-md bg-zinc-900 border border-zinc-800 font-mono">
                  Inversion Defense
                </span>
              </div>
              <p className="text-xs text-zinc-400 hidden xl:block">
                Atmospheric boundary layer tracking & clinical bio-dosimetry
              </p>
            </div>
          </div>

          {/* Search Any City, Town, or PIN Code */}
          <div ref={searchContainerRef} className="relative flex-1 max-w-md mx-2">
            <div className="relative flex items-center">
              <Search className="absolute left-3 w-4 h-4 text-zinc-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Search any city, town, or PIN code (e.g. 110001, Ghaziabad)..."
                value={searchQuery}
                onFocus={() => {
                  if (searchResults.length > 0) setIsSearchOpen(true);
                }}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-9 py-1.5 bg-zinc-900 border border-zinc-800 hover:border-zinc-700 focus:border-emerald-500 rounded-lg text-xs font-medium text-zinc-200 placeholder-zinc-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 transition-colors"
                aria-label="Search city, town, or postal code"
              />
              {isSearching && (
                <Loader2 className="absolute right-3 w-3.5 h-3.5 text-zinc-400 animate-spin" />
              )}
            </div>

            {/* Dropdown Results */}
            {isSearchOpen && (
              <div className="absolute top-full left-0 right-0 mt-1.5 bg-zinc-900 border border-zinc-800 rounded-xl shadow-xl overflow-hidden z-50 max-h-64 overflow-y-auto">
                <div className="p-1.5 border-b border-zinc-800/80 flex items-center justify-between text-[11px] text-zinc-400 px-3">
                  <span>Search results</span>
                  <button
                    onClick={handleDeviceLocation}
                    disabled={isLocatingDevice}
                    className="text-emerald-400 hover:text-emerald-300 flex items-center gap-1 font-medium transition-colors"
                  >
                    <Navigation className="w-3 h-3" />
                    <span>{isLocatingDevice ? 'Detecting...' : 'Use my GPS'}</span>
                  </button>
                </div>

                {searchResults.length > 0 ? (
                  <div className="py-1">
                    {searchResults.map((loc) => (
                      <button
                        key={loc.id}
                        onClick={() => {
                          onSelectLocation(loc);
                          setIsSearchOpen(false);
                          setSearchQuery('');
                        }}
                        className="w-full text-left px-3 py-2 text-xs hover:bg-zinc-800/80 flex items-center justify-between text-zinc-200 transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                          <span className="font-medium text-zinc-100">{loc.name}</span>
                          <span className="text-zinc-500 text-[11px] font-mono">({loc.country})</span>
                        </div>
                        <span className="text-[10px] text-zinc-500 font-mono">
                          {loc.latitude.toFixed(2)}°, {loc.longitude.toFixed(2)}°
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="py-3 px-3 text-center text-xs text-zinc-400">
                    No places found for &quot;{searchQuery}&quot;. Try city name or 6-digit PIN code.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Location Switcher & Controls */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Quick Presets Dropdown */}
            <div className="relative hidden md:flex items-center">
              <MapPin className="absolute left-2.5 w-4 h-4 text-zinc-400 pointer-events-none" />
              <select
                aria-label="Select preset location"
                value={currentLocation.isCustom ? 'custom' : currentLocation.id}
                onChange={(e) => {
                  if (e.target.value === 'custom') return;
                  const found = PRESET_LOCATIONS.find((p) => p.id === e.target.value);
                  if (found) onSelectLocation(found);
                }}
                className="pl-8 pr-7 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs font-medium text-zinc-200 hover:border-zinc-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 appearance-none cursor-pointer transition-colors"
              >
                {currentLocation.isCustom && (
                  <option value="custom" className="bg-zinc-900 text-emerald-400">
                    📍 {currentLocation.name}
                  </option>
                )}
                {PRESET_LOCATIONS.map((loc) => (
                  <option key={loc.id} value={loc.id} className="bg-zinc-900 text-zinc-200">
                    {loc.name} ({loc.country})
                  </option>
                ))}
              </select>
            </div>

            {/* GPS Locate Button on mobile */}
            <button
              onClick={handleDeviceLocation}
              disabled={isLocatingDevice}
              aria-label="Detect GPS Location"
              title="Detect my current location"
              className="md:hidden p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-emerald-400 hover:border-zinc-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 transition-colors"
            >
              <Navigation className="w-4 h-4" />
            </button>

            {/* Refresh Button */}
            <button
              onClick={onRefresh}
              disabled={isRefreshing}
              aria-label="Refresh telemetry data"
              title="Refresh live telemetry"
              className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-zinc-100 hover:border-zinc-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-emerald-400' : ''}`} />
            </button>

            {/* Telemetry Status Indicator */}
            <div
              className={`hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono border ${
                isLiveOrCached === 'live'
                  ? 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300'
                  : isLiveOrCached === 'cached'
                  ? 'bg-zinc-900 border-zinc-800 text-zinc-400'
                  : 'bg-amber-950/40 border-amber-800/60 text-amber-300'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>
                {isLiveOrCached === 'live'
                  ? 'Live telemetry'
                  : isLiveOrCached === 'cached'
                  ? 'Cached (15m)'
                  : 'Physics model'}
              </span>
            </div>

            {/* AI Config Button */}
            <button
              onClick={openKeyModal}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 text-xs font-medium text-zinc-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              aria-label="Open AI configuration"
            >
              <Key className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">AI Engine</span>
            </button>

            {/* Dark Mode Toggle */}
            <button
              onClick={onToggleDarkMode}
              className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-zinc-100 hover:border-zinc-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 transition-colors"
              aria-label="Toggle color theme"
            >
              {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-zinc-400" />}
            </button>
          </div>
        </div>
      </header>

      {/* AI Key Configuration Modal */}
      {showKeyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-xl p-6 shadow-2xl relative">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-semibold text-zinc-100">
                  AI Model Configuration
                </h3>
              </div>
              <button
                onClick={() => setShowKeyModal(false)}
                className="text-zinc-400 hover:text-zinc-200 text-sm focus:outline-none"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-zinc-400 mb-4 leading-relaxed">
              AeroGuard AI runs a multi-model architecture. By default, it operates on a zero-quota deterministic clinical fallback engine. You can enter a Google Gemini or Anthropic Claude API key to enable live LLM reasoning.
            </p>

            <form onSubmit={handleSaveKeys} className="space-y-4">
              {/* Active Provider Selector */}
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Active Reasoning Provider
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setProviderInput('gemini')}
                    className={`py-1.5 px-2 rounded-lg text-xs font-medium border text-center transition-colors ${
                      providerInput === 'gemini'
                        ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300 font-semibold'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                    }`}
                  >
                    Google Gemini
                  </button>
                  <button
                    type="button"
                    onClick={() => setProviderInput('claude')}
                    className={`py-1.5 px-2 rounded-lg text-xs font-medium border text-center transition-colors ${
                      providerInput === 'claude'
                        ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300 font-semibold'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                    }`}
                  >
                    Claude 3.5
                  </button>
                  <button
                    type="button"
                    onClick={() => setProviderInput('offline')}
                    className={`py-1.5 px-2 rounded-lg text-xs font-medium border text-center transition-colors ${
                      providerInput === 'offline'
                        ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300 font-semibold'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                    }`}
                  >
                    Offline Math
                  </button>
                </div>
              </div>

              {/* Gemini Key Input */}
              {providerInput === 'gemini' && (
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Google Gemini API Key
                  </label>
                  <input
                    type="password"
                    placeholder="AIzaSy..."
                    value={geminiKeyInput}
                    onChange={(e) => setGeminiKeyInput(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 font-mono"
                  />
                  <span className="text-[11px] text-zinc-500 mt-1 block">
                    Get a key for free from{' '}
                    <a
                      href="https://aistudio.google.com/"
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-400 hover:underline"
                    >
                      Google AI Studio
                    </a>
                  </span>
                </div>
              )}

              {/* Claude Key Input */}
              {providerInput === 'claude' && (
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Anthropic Claude API Key
                  </label>
                  <input
                    type="password"
                    placeholder="sk-ant-..."
                    value={claudeKeyInput}
                    onChange={(e) => setClaudeKeyInput(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 font-mono"
                  />
                  <span className="text-[11px] text-zinc-500 mt-1 block">
                    Keys are stored locally in your browser session only.
                  </span>
                </div>
              )}

              {/* Offline Provider Notice */}
              {providerInput === 'offline' && (
                <div className="p-3 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-400 leading-relaxed">
                  Deterministic mode is active. Uses offline CPCB mathematical interpolation, diurnal boundary layer equations, and clinical bio-dosimetry without making external AI API requests.
                </div>
              )}

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowKeyModal(false)}
                  className="px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5"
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
