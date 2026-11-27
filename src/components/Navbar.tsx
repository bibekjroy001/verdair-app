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
    }, 900);
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full backdrop-blur-md bg-slate-950/85 border-b border-slate-800/80 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Logo & Brand */}
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-cyan-500 via-teal-400 to-emerald-400 flex items-center justify-center shadow-lg shadow-cyan-500/20 text-slate-950">
              <Wind className="w-6 h-6 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold tracking-tight text-lg text-white font-mono">
                  AeroGuard<span className="text-cyan-400">.AI</span>
                </span>
                <span className="hidden sm:inline-flex px-2 py-0.5 text-[10px] font-semibold tracking-wider uppercase rounded-full bg-cyan-950/80 text-cyan-300 border border-cyan-800/60">
                  Inversion Defense
                </span>
              </div>
              <p className="text-[11px] text-slate-400 hidden md:block">
                Diurnal Atmospheric Shield & Clinical Bio-Dosimetry
              </p>
            </div>
          </div>

          {/* Location Selector & Controls */}
          <div className="flex items-center gap-2 sm:gap-4">
            {/* Location Switcher */}
            <div className="relative flex items-center">
              <MapPin className="absolute left-2.5 w-4 h-4 text-cyan-400 pointer-events-none" />
              <select
                aria-label="Select location"
                value={currentLocation.id}
                onChange={(e) => {
                  const found = PRESET_LOCATIONS.find((p) => p.id === e.target.value);
                  if (found) onSelectLocation(found);
                }}
                className="pl-8 pr-7 py-1.5 bg-slate-900 border border-slate-700/80 rounded-lg text-xs font-medium text-slate-200 hover:border-cyan-500/50 focus:outline-none focus:ring-2 focus:ring-cyan-500/40 appearance-none cursor-pointer transition"
              >
                {PRESET_LOCATIONS.map((loc) => (
                  <option key={loc.id} value={loc.id} className="bg-slate-900 text-slate-200">
                    {loc.name} ({loc.country})
                  </option>
                ))}
              </select>
            </div>

            {/* Refresh Button */}
            <button
              onClick={onRefresh}
              disabled={isRefreshing}
              title="Refresh live atmospheric data"
              className="p-1.5 text-slate-400 hover:text-cyan-400 hover:bg-slate-900 rounded-lg border border-slate-800 transition disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-cyan-400' : ''}`} />
            </button>

            {/* Connection Status Pill */}
            <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border bg-slate-900/60 border-slate-800">
              <Radio
                className={`w-3 h-3 ${
                  isLiveOrCached === 'live'
                    ? 'text-emerald-400 animate-pulse'
                    : isLiveOrCached === 'cached'
                    ? 'text-amber-400'
                    : 'text-indigo-400'
                }`}
              />
              <span className="text-slate-300">
                {isLiveOrCached === 'live' ? 'Live Telemetry' : isLiveOrCached === 'cached' ? 'Cached (15m)' : 'Offline Physics'}
              </span>
            </div>

            {/* API Key Modal Button */}
            <button
              onClick={openKeyModal}
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-cyan-950/50 hover:bg-cyan-900/50 border border-cyan-800/60 text-cyan-300 rounded-lg text-xs font-medium transition shadow-sm"
            >
              <Key className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">AI Keys</span>
            </button>

            {/* Theme Toggle */}
            <button
              onClick={onToggleDarkMode}
              className="p-1.5 text-slate-400 hover:text-slate-100 hover:bg-slate-900 rounded-lg border border-slate-800 transition"
              title={isDarkMode ? 'Switch to daylight theme' : 'Switch to night theme'}
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* AI Key Configuration Modal */}
      {showKeyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border border-slate-700/80 rounded-2xl max-w-md w-full p-6 shadow-2xl shadow-cyan-500/10">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-cyan-400" />
                <h3 className="font-semibold text-slate-100 text-base">AI Engine Configuration</h3>
              </div>
              <button
                onClick={() => setShowKeyModal(false)}
                className="text-slate-400 hover:text-slate-200 text-sm font-bold p-1"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-400 mt-2 mb-4 leading-relaxed">
              AeroGuard AI operates fully offline with its deterministic physics and clinical engine. You can optionally add your Google Gemini or Anthropic Claude API keys for deep generative Q&A.
            </p>

            <form onSubmit={handleSaveKeys} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Active Intelligence Mode
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setProviderInput('offline')}
                    className={`py-2 px-2 text-xs rounded-lg border text-center font-medium transition ${
                      providerInput === 'offline'
                        ? 'bg-cyan-950/80 border-cyan-500 text-cyan-300 shadow-sm'
                        : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Deterministic (Offline)
                  </button>
                  <button
                    type="button"
                    onClick={() => setProviderInput('gemini')}
                    className={`py-2 px-2 text-xs rounded-lg border text-center font-medium transition ${
                      providerInput === 'gemini'
                        ? 'bg-cyan-950/80 border-cyan-500 text-cyan-300 shadow-sm'
                        : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Gemini 2.5
                  </button>
                  <button
                    type="button"
                    onClick={() => setProviderInput('claude')}
                    className={`py-2 px-2 text-xs rounded-lg border text-center font-medium transition ${
                      providerInput === 'claude'
                        ? 'bg-cyan-950/80 border-cyan-500 text-cyan-300 shadow-sm'
                        : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Claude 3.5
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Google Gemini API Key
                </label>
                <input
                  type="password"
                  placeholder="AIzaSy..."
                  value={geminiKeyInput}
                  onChange={(e) => setGeminiKeyInput(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Anthropic Claude API Key (Optional)
                </label>
                <input
                  type="password"
                  placeholder="sk-ant-..."
                  value={claudeKeyInput}
                  onChange={(e) => setClaudeKeyInput(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                />
              </div>

              {keySavedMessage && (
                <div className="p-2 rounded bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs text-center">
                  Settings saved successfully!
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowKeyModal(false)}
                  className="px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold rounded-lg transition"
                >
                  Save Configuration
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
