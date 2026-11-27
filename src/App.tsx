import { useState, useEffect, useCallback } from 'react';
import { Navbar } from './components/Navbar';
import { AqiRadar } from './components/AqiRadar';
import { InversionTimeline } from './components/InversionTimeline';
import { FamilyScheduler } from './components/FamilyScheduler';
import { IndoorShieldLab } from './components/IndoorShieldLab';
import { DirectImpactLedger } from './components/DirectImpactLedger';
import { CitizenReportModal } from './components/CitizenReportModal';
import { GeminiCoPilot } from './components/GeminiCoPilot';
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
import type { VulnerabilityPersona } from './utils/bioDosimetry';
import {
  Activity,
  Bot,
  Box,
  Calendar,
  Layers,
  LayoutDashboard,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from 'lucide-react';

export function App() {
  const [currentLocation, setCurrentLocation] = useState<LocationPreset>(PRESET_LOCATIONS[0]);
  const [metrics, setMetrics] = useState<AirQualityMetrics>(() => getRealisticMockFallback(PRESET_LOCATIONS[0]));
  const [inversion, setInversion] = useState<InversionAnalysis>(() => computeDiurnalBoundaryLayer(metrics.aqiResult.aqi));
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [connectionStatus, setConnectionStatus] = useState<'live' | 'cached' | 'fallback'>('live');
  // Default to false for Weather.com Bright Mode
  const [isDarkMode, setIsDarkMode] = useState<boolean>(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'inversion' | 'scheduler' | 'indoor' | 'impact' | 'copilot'>('overview');
  const [sharedPersona, setSharedPersona] = useState<VulnerabilityPersona>('INFANT_TODDLER');
  const [showAdvancedData, setShowAdvancedData] = useState<boolean>(false);

  // Real-time Voice Sentinel Hook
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

  const handleAskAiForPlan = (_persona: VulnerabilityPersona) => {
    setActiveTab('copilot');
  };

  return (
    <div className={`min-h-screen ${isDarkMode ? 'dark bg-zinc-950 text-zinc-100' : 'bg-[#F5F7F9] text-slate-900'} flex flex-col font-sans antialiased selection:bg-blue-500/20 selection:text-blue-600`}>
      {/* Weather.com Top Header */}
      <Navbar
        currentLocation={currentLocation}
        onSelectLocation={handleSelectLocation}
        onRefresh={handleManualRefresh}
        isRefreshing={isRefreshing}
        isLiveOrCached={connectionStatus}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
      />

      {/* Main 3-Column Weather.com Architecture */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Navigation Rail (Weather.com Desktop Sidebar ~200px / 3 cols) */}
          <aside className="lg:col-span-3">
            <div className="sticky top-20 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-3 shadow-xs">
              <div className="px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                Airshed Forecasts
              </div>
              <nav aria-label="Sidebar navigation" className="space-y-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('overview')}
                  className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-all ${
                    activeTab === 'overview'
                      ? 'bg-[#1B4DE4] text-white shadow-xs'
                      : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  <LayoutDashboard className="w-4 h-4 shrink-0" />
                  <span>Today&apos;s Overview</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('inversion')}
                  className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-all ${
                    activeTab === 'inversion'
                      ? 'bg-[#1B4DE4] text-white shadow-xs'
                      : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  <Layers className="w-4 h-4 shrink-0" />
                  <span>Hourly Inversion</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('scheduler')}
                  className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-all ${
                    activeTab === 'scheduler'
                      ? 'bg-[#1B4DE4] text-white shadow-xs'
                      : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  <Calendar className="w-4 h-4 shrink-0" />
                  <span>Family Daily Routine</span>
                </button>
              </nav>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-zinc-800 px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                Smog Defense Lab
              </div>
              <nav aria-label="Lab navigation" className="space-y-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('indoor')}
                  className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-all ${
                    activeTab === 'indoor'
                      ? 'bg-[#1B4DE4] text-white shadow-xs'
                      : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  <Box className="w-4 h-4 shrink-0" />
                  <span>Indoor Air & DIY Filter</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('impact')}
                  className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-all ${
                    activeTab === 'impact'
                      ? 'bg-[#1B4DE4] text-white shadow-xs'
                      : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  <Activity className="w-4 h-4 shrink-0" />
                  <span>Health Exposure & Savings</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('copilot')}
                  className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-all ${
                    activeTab === 'copilot'
                      ? 'bg-[#1B4DE4] text-white shadow-xs'
                      : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  <Bot className="w-4 h-4 shrink-0" />
                  <span>AI Smog Co-Pilot</span>
                </button>
              </nav>
            </div>
          </aside>

          {/* Center Main Content Area (9 cols on Desktop) */}
          <main className="lg:col-span-9 space-y-6">
            {/* Top Atmospheric Overview (Rendered on 'overview' tab) */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                {/* Central Reactive Botanical Sentinel & Voice Assistant */}
                <div className="flex flex-col items-center">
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
                    <div className="mt-2 text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-3 py-1.5 rounded-full">
                      {voiceError}
                    </div>
                  )}

                  {/* Clean Advanced Data Drawer Toggle */}
                  <div className="mt-4 text-center">
                    <button
                      type="button"
                      onClick={() => setShowAdvancedData(!showAdvancedData)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-zinc-300 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-all shadow-xs cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      <span>{showAdvancedData ? 'Hide Advanced Airshed Data' : 'Explore Advanced Airshed & Science Data'}</span>
                      {showAdvancedData ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                {/* Collapsible Advanced Airshed & Telemetry Section */}
                {showAdvancedData && (
                  <div className="space-y-6 pt-2">
                    <AqiRadar
                      metrics={metrics}
                      inversion={inversion}
                      onOpenReportModal={() => setIsReportModalOpen(true)}
                      onImproveLocation={handleManualRefresh}
                    />
                    <InversionTimeline inversion={inversion} />
                  </div>
                )}
              </div>
            )}

            {/* Individual Feature Tabs */}
            {activeTab === 'inversion' && (
              <InversionTimeline inversion={inversion} />
            )}

            {activeTab === 'scheduler' && (
              <FamilyScheduler
                aqiData={metrics.aqiResult}
                inversion={inversion}
                onAskAiForPlan={handleAskAiForPlan}
                selectedPersona={sharedPersona}
                onSelectPersona={setSharedPersona}
              />
            )}

            {activeTab === 'indoor' && (
              <IndoorShieldLab />
            )}

            {activeTab === 'impact' && (
              <DirectImpactLedger currentPm25={metrics.pm25} />
            )}

            {activeTab === 'copilot' && (
              <GeminiCoPilot
                aqiData={metrics.aqiResult}
                inversion={inversion}
                locationName={metrics.locationName}
                selectedPersona={sharedPersona}
                onSelectPersona={setSharedPersona}
              />
            )}
          </main>
        </div>
      </div>

      {/* Citizen Incident Reporter Modal */}
      <CitizenReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        currentLocationName={currentLocation.name}
      />

      {/* Weather.com Style Clean Footer */}
      <footer className="mt-auto border-t border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 py-6 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-bold text-[#1B4DE4] dark:text-blue-400">AeroGuard AI</span>
            <span>·</span>
            <span>The Weather Channel & CPCB atmospheric boundary layer standard</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
            <span>Open-Meteo Air Quality Telemetry</span>
            <span>·</span>
            <span>Corsi-Rosenthal Physics</span>
            <span>·</span>
            <span>Clinical Dosimetry</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
