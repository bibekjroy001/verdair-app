import { useState, useEffect, useCallback } from 'react';
import { Navbar } from './components/Navbar';
import { AqiRadar } from './components/AqiRadar';
import { InversionTimeline } from './components/InversionTimeline';
import { CitizenReportModal } from './components/CitizenReportModal';
import { RealisticPlant } from './components/RealisticPlant';
import { useVoiceSentinel } from './hooks/useVoiceSentinel';
import {
  PRESET_LOCATIONS,
  fetchAirQualityData,
  getRealisticMockFallback,
} from './services/openMeteoService';
import type { LocationPreset, AirQualityMetrics } from './services/openMeteoService';
import { computeDiurnalBoundaryLayer } from './utils/inversionEngine';
import type { InversionAnalysis } from './utils/inversionEngine';
import {
  ChevronDown,
  ChevronUp,
  Wind,
  Footprints,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

export function App() {
  const [currentLocation, setCurrentLocation] = useState<LocationPreset>(PRESET_LOCATIONS[0]);
  const [metrics, setMetrics] = useState<AirQualityMetrics>(() => getRealisticMockFallback(PRESET_LOCATIONS[0]));
  const [inversion, setInversion] = useState<InversionAnalysis>(() => computeDiurnalBoundaryLayer(metrics.aqiResult.aqi));
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [connectionStatus, setConnectionStatus] = useState<'live' | 'cached' | 'fallback'>('live');
  const [isDarkMode, setIsDarkMode] = useState<boolean>(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState<boolean>(false);
  const [showAdvancedData, setShowAdvancedData] = useState<boolean>(false);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const {
    isListening,
    isSpeaking,
    transcript,
    plantReply,
    voiceError,
    toggleListening,
  } = useVoiceSentinel({ metrics, inversion });

  const loadData = useCallback(async (preset: LocationPreset, forceRefresh: boolean = false) => {
    setIsRefreshing(true);
    try {
      const data = await fetchAirQualityData(preset, forceRefresh);
      setMetrics(data);
      const inv = computeDiurnalBoundaryLayer(data.aqiResult.aqi);
      setInversion(inv);
      if (data.isMockFallback) {
        setConnectionStatus('fallback');
      } else if (data.isCached) {
        setConnectionStatus('cached');
      } else {
        setConnectionStatus('live');
      }
    } catch {
      const fallback = getRealisticMockFallback(preset);
      setMetrics(fallback);
      setInversion(computeDiurnalBoundaryLayer(fallback.aqiResult.aqi));
      setConnectionStatus('fallback');
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData(currentLocation, false);
  }, [currentLocation, loadData]);

  const handleSelectLocation = (preset: LocationPreset) => {
    setCurrentLocation(preset);
  };

  const handleManualRefresh = () => {
    loadData(currentLocation, true);
  };

  const aqi = metrics.aqiResult.aqi;
  const isSevere = aqi > 200;
  const isPoor = aqi > 100 && aqi <= 200;

  return (
    <div className={`min-h-screen ${isDarkMode ? 'dark bg-black text-zinc-100' : 'bg-[#FBFBFD] text-slate-900'} flex flex-col font-sans antialiased selection:bg-blue-500/20 selection:text-blue-600`}>
      {/* Clean Navbar */}
      <Navbar
        currentLocation={currentLocation}
        onSelectLocation={handleSelectLocation}
        onRefresh={handleManualRefresh}
        isRefreshing={isRefreshing}
        isLiveOrCached={connectionStatus}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
      />

      {/* Main Single-Screen Serenity Container */}
      <div className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 flex flex-col items-center">
        {/* Living Houseplant Centerpiece */}
        <section aria-label="Living Plant Assistant" className="w-full flex flex-col items-center">
          <RealisticPlant
            metrics={metrics}
            inversion={inversion}
            isListening={isListening}
            isSpeaking={isSpeaking}
            transcriptText={transcript}
            plantReplyText={plantReply}
            onToggleMic={toggleListening}
          />

          {voiceError && (
            <div className="mt-2 text-xs text-amber-800 dark:text-amber-300 bg-amber-500/10 border border-amber-500/20 px-4 py-1.5 rounded-full">
              {voiceError}
            </div>
          )}
        </section>

        {/* Grandmother-Friendly Everyday Human Guidance (The 3 Questions) */}
        <section
          aria-label="Daily Air Quality Guidance"
          className="w-full max-w-2xl mt-8 space-y-4 animate-fadeIn"
        >
          {/* High-Level Air Quality Banner */}
          <div
            className={`p-4 sm:p-5 rounded-3xl border flex items-center justify-between gap-4 transition-colors ${
              isSevere
                ? 'bg-rose-500/10 border-rose-500/20 text-rose-950 dark:text-rose-200'
                : isPoor
                ? 'bg-amber-500/10 border-amber-500/20 text-amber-950 dark:text-amber-200'
                : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-950 dark:text-emerald-200'
            }`}
          >
            <div className="flex items-center gap-3.5">
              <div
                className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                  isSevere
                    ? 'bg-rose-500 text-white'
                    : isPoor
                    ? 'bg-amber-500 text-white'
                    : 'bg-emerald-500 text-white'
                }`}
              >
                {isSevere ? (
                  <AlertTriangle className="w-5 h-5" />
                ) : (
                  <CheckCircle2 className="w-5 h-5" />
                )}
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold tracking-tight">
                  {isSevere
                    ? 'Air is Heavy & Smoggy Outside'
                    : isPoor
                    ? 'Moderate Dust & Smog in the Air'
                    : 'Clean Fresh Air Today'}
                </h2>
                <p className="text-xs sm:text-sm opacity-85 mt-0.5">
                  {isSevere
                    ? 'Stay comfortable inside this morning. Keep doors closed.'
                    : isPoor
                    ? 'Light outdoor activities are okay in the afternoon.'
                    : 'Great weather for open windows and outdoor walks.'}
                </p>
              </div>
            </div>

            <div className="text-right shrink-0">
              <span className="text-2xl sm:text-3xl font-bold font-mono block">
                {aqi}
              </span>
              <span className="text-[11px] font-medium uppercase tracking-wider opacity-70">
                Air Score
              </span>
            </div>
          </div>

          {/* 3 Large Action Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* Card 1: Windows & Fresh Air */}
            <div className="p-4 sm:p-5 rounded-3xl bg-white/80 dark:bg-zinc-900/80 border border-black/[0.06] dark:border-white/[0.08] shadow-xs">
              <div className="flex items-center gap-2.5 mb-2">
                <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <Wind className="w-4 h-4" />
                </div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Home Windows
                </h3>
              </div>
              <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-zinc-100">
                {isSevere
                  ? 'Keep Windows Closed'
                  : isPoor
                  ? 'Open Briefly at 2:00 PM'
                  : 'Open Windows Freely'}
              </p>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 leading-relaxed">
                {isSevere
                  ? 'Cold morning air traps smoke outside. Cleanest air will be around 2:00 PM.'
                  : isPoor
                  ? 'Ventilate for 20 minutes when the afternoon sun warms up the city.'
                  : 'Gentle breeze will refresh your home air naturally.'}
              </p>
            </div>

            {/* Card 2: Outdoor Walk */}
            <div className="p-4 sm:p-5 rounded-3xl bg-white/80 dark:bg-zinc-900/80 border border-black/[0.06] dark:border-white/[0.08] shadow-xs">
              <div className="flex items-center gap-2.5 mb-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <Footprints className="w-4 h-4" />
                </div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Outside Walk
                </h3>
              </div>
              <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-zinc-100">
                {isSevere
                  ? 'Walk After 2:00 PM'
                  : isPoor
                  ? 'Afternoon Walk is Fine'
                  : 'Safe for Walking Anytime'}
              </p>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 leading-relaxed">
                {isSevere
                  ? 'Avoid early morning walk. Afternoon sun lifts the heavy smog layer.'
                  : isPoor
                  ? 'A gentle walk between 2:00 PM and 4:30 PM is most comfortable.'
                  : 'Pleasant conditions for your daily stroll in the park.'}
              </p>
            </div>
          </div>

          {/* Card 3: 1 Simple Indoor Tip */}
          <div className="p-4 sm:p-5 rounded-3xl bg-white/80 dark:bg-zinc-900/80 border border-black/[0.06] dark:border-white/[0.08] shadow-xs flex items-start gap-3.5">
            <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0 mt-0.5">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-0.5">
                Simple Indoor Protection
              </h3>
              <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                {isSevere
                  ? 'Keep room purifier or fan filter running. Avoid burning agarbatti or incense this morning.'
                  : isPoor
                  ? 'Wipe surfaces with a damp cloth to capture settling household dust.'
                  : 'Indoor air is clean. Keep indoor plants well-watered near daylight.'}
              </p>
            </div>
          </div>

          {/* Collapsible Deep-Dive Science Drawer Toggle */}
          <div className="pt-4 text-center">
            <button
              type="button"
              onClick={() => setShowAdvancedData(!showAdvancedData)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-medium backdrop-blur-xl bg-black/[0.04] dark:bg-white/[0.08] hover:bg-black/[0.07] dark:hover:bg-white/[0.12] border border-black/[0.05] dark:border-white/[0.08] text-slate-700 dark:text-zinc-300 transition-all cursor-pointer shadow-2xs"
            >
              <span>{showAdvancedData ? 'Hide Detailed Science Charts' : 'View Detailed Air Data & Charts'}</span>
              {showAdvancedData ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
            </button>
          </div>

          {/* Deep-Dive Expandable Section */}
          {showAdvancedData && (
            <div className="pt-4 space-y-6 animate-fadeIn transition-all duration-500">
              <div className="w-12 h-1 bg-black/10 dark:bg-white/15 rounded-full mx-auto" />
              <AqiRadar
                metrics={metrics}
                inversion={inversion}
                onOpenReportModal={() => setIsReportModalOpen(true)}
                onImproveLocation={handleManualRefresh}
              />
              <InversionTimeline inversion={inversion} />
            </div>
          )}
        </section>
      </div>

      {/* Citizen Report Modal */}
      <CitizenReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        currentLocationName={currentLocation.name}
      />

      {/* Minimal Footer */}
      <footer className="mt-auto border-t border-black/[0.05] dark:border-white/[0.06] py-6 text-xs text-slate-400 dark:text-zinc-500 text-center">
        <p>AeroGuard AI · Created for families navigating winter urban smog</p>
      </footer>
    </div>
  );
}

export default App;
