import React, { useState } from 'react';
import { Wind, MapPin, Key, ShieldCheck, Sun, Moon, Radio, RefreshCw } from 'lucide-react';
import { PRESET_LOCATIONS } from '../services/openMeteoService';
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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Logo & Brand */}
          <div className="flex items-center gap-3">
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
              <p className="text-xs text-zinc-400 hidden md:block">
                Atmospheric boundary layer tracking & clinical bio-dosimetry
              </p>
            </div>
          </div>

          {/* Location Selector & Controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Location Switcher */}
            <div className="relative flex items-center">
              <MapPin className="absolute left-2.5 w-4 h-4 text-zinc-400 pointer-events-none" />
              <select
                aria-label="Select location"
                value={currentLocation.id}
                onChange={(e) => {
                  const found = PRESET_LOCATIONS.find((p) => p.id === e.target.value);
                  if (found) onSelectLocation(found);
                }}
                className="pl-8 pr-7 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs font-medium text-zinc-200 hover:border-zinc-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 appearance-none cursor-pointer transition-colors"
              >
                {PRESET_LOCATIONS.map((loc) => (
                  <option key={loc.id} value={loc.id} className="bg-zinc-900 text-zinc-200">
                    {loc.name} ({loc.country})
                  </option>
                ))}
              </select>
            </div>

            {/* Refresh Button */}
            <button
              onClick={onRefresh}
              disabled={isRefreshing}
              title="Refresh atmospheric telemetry"
              className="p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 rounded-lg border border-zinc-800 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-zinc-200' : ''}`} />
            </button>

            {/* Connection Status Pill */}
            <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs border bg-zinc-900/60 border-zinc-800">
              <Radio
                className={`w-3 h-3 ${
                  isLiveOrCached === 'live'
                    ? 'text-emerald-400'
                    : isLiveOrCached === 'cached'
                    ? 'text-amber-400'
                    : 'text-zinc-400'
                }`}
              />
              <span className="text-zinc-300">
                {isLiveOrCached === 'live' ? 'Live telemetry' : isLiveOrCached === 'cached' ? 'Cached (15m)' : 'Offline physics'}
              </span>
            </div>

            {/* AI Key Modal Button */}
            <button
              onClick={openKeyModal}
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-zinc-100 rounded-lg text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <Key className="w-3.5 h-3.5 text-zinc-400" />
              <span className="hidden sm:inline">Engine keys</span>
            </button>

            {/* Theme Toggle */}
            <button
              onClick={onToggleDarkMode}
              className="p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 rounded-lg border border-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              title={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* AI Key Configuration Modal */}
      {showKeyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <h3 className="font-semibold text-zinc-100 text-base">Engine configuration</h3>
              </div>
              <button
                onClick={() => setShowKeyModal(false)}
                className="text-zinc-400 hover:text-zinc-200 text-xs p-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-zinc-400 mt-2 mb-4 leading-relaxed">
              AeroGuard AI runs deterministically offline. Connect Google Gemini or Anthropic Claude API keys for interactive synthesis and natural language guidance.
            </p>

            <form onSubmit={handleSaveKeys} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Intelligence mode
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setProviderInput('offline')}
                    className={`py-2 px-2 text-xs rounded-lg border text-center font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                      providerInput === 'offline'
                        ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
                    }`}
                  >
                    Deterministic (Offline)
                  </button>
                  <button
                    type="button"
                    onClick={() => setProviderInput('gemini')}
                    className={`py-2 px-2 text-xs rounded-lg border text-center font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                      providerInput === 'gemini'
                        ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
                    }`}
                  >
                    Gemini 2.5
                  </button>
                  <button
                    type="button"
                    onClick={() => setProviderInput('claude')}
                    className={`py-2 px-2 text-xs rounded-lg border text-center font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                      providerInput === 'claude'
                        ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
                    }`}
                  >
                    Claude 3.5
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Google Gemini API key
                </label>
                <input
                  type="password"
                  placeholder="AIzaSy..."
                  value={geminiKeyInput}
                  onChange={(e) => setGeminiKeyInput(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Anthropic Claude API key (optional)
                </label>
                <input
                  type="password"
                  placeholder="sk-ant-..."
                  value={claudeKeyInput}
                  onChange={(e) => setClaudeKeyInput(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 font-mono"
                />
              </div>

              {keySavedMessage && (
                <div className="p-2.5 rounded-lg bg-emerald-950/60 border border-emerald-800/60 text-emerald-300 text-xs text-center font-medium">
                  Settings saved
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowKeyModal(false)}
                  className="px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  Save configuration
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
