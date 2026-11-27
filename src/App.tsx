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
  Sparkles,
  ChevronDown,
  ChevronUp,
  Leaf,
} from 'lucide-react';

type TabKey = 'overview' | 'inversion' | 'scheduler' | 'indoor' | 'impact' | 'copilot';

interface TabItem {
  key: TabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TABS: TabItem[] = [
  { key: 'overview', label: 'Overview', icon: Leaf },
  { key: 'inversion', label: 'Inversion', icon: Layers },
  { key: 'scheduler', label: 'Family Routine', icon: Calendar },
  { key: 'indoor', label: 'Indoor Shield', icon: Box },
  { key: 'impact', label: 'Impact Ledger', icon: Activity },
  { key: 'copilot', label: 'AI Co-Pilot', icon: Bot },
];

export function App() {
  const [currentLocation, setCurrentLocation] = useState<LocationPreset>(PRESET_LOCATIONS[0]);
  const [metrics, setMetrics] = useState<AirQualityMetrics>(() => getRealisticMockFallback(PRESET_LOCATIONS[0]));
  const [inversion, setInversion] = useState<InversionAnalysis>(() => computeDiurnalBoundaryLayer(metrics.aqiResult.aqi));
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [connectionStatus, setConnectionStatus] = useState<'live' | 'cached' | 'fallback'>('live');
  const [isDarkMode, setIsDarkMode] = useState<boolean>(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [sharedPersona, setSharedPersona] = useState<VulnerabilityPersona>('INFANT_TODDLER');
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

  const handleAskAiForPlan = (_persona: VulnerabilityPersona) => {
    setActiveTab('copilot');
  };

  return (
    <div className={`min-h-screen ${isDarkMode ? 'dark bg-black text-zinc-100' : 'bg-[#FBFBFD] text-slate-900'} flex flex-col font-sans antialiased selection:bg-blue-500/20 selection:text-blue-600`}>
      {/* Apple Frosted Navigation Bar */}
      <Navbar
        currentLocation={currentLocation}
        onSelectLocation={handleSelectLocation}
        onRefresh={handleManualRefresh}
        isRefreshing={isRefreshing}
        isLiveOrCached={connectionStatus}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
      />

      {/* Main Container */}
      <div className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col items-center">
        {/* Apple Native Segmented Control */}
        <nav
          aria-label="App sections"
          className="w-fit max-w-full mx-auto mb-8 p-1 backdrop-blur-xl bg-black/[0.04] dark:bg-white/[0.08] border border-black/[0.04] dark:border-white/[0.06] rounded-full flex items-center justify-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar shadow-xs px-2"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-medium transition-all shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-blue-500' : ''}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Content View */}
        <main className="w-full">
          {/* Overview Hero Stage */}
          {activeTab === 'overview' && (
            <div className="space-y-8 animate-fadeIn">
              {/* Undisputed Hero Botanical Bio-Sentinel */}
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
                  <div className="mt-2 text-xs text-amber-700 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 px-3.5 py-1 rounded-full">
                    {voiceError}
                  </div>
                )}

                {/* Apple Drawer Toggle Button */}
                <div className="mt-6 text-center">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedData(!showAdvancedData)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium backdrop-blur-xl bg-black/[0.04] dark:bg-white/[0.08] hover:bg-black/[0.07] dark:hover:bg-white/[0.12] border border-black/[0.05] dark:border-white/[0.08] text-slate-800 dark:text-zinc-200 transition-all cursor-pointer shadow-2xs"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                    <span>{showAdvancedData ? 'Collapse Science & Telemetry' : 'Deep-Dive Science & Airshed Telemetry'}</span>
                    {showAdvancedData ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
                  </button>
                </div>
              </div>

              {/* Fluid Expandable Apple Data Sheet */}
              {showAdvancedData && (
                <section
                  aria-label="Advanced Airshed Data"
                  className="space-y-6 pt-2 animate-fadeIn transition-all duration-500"
                >
                  <div className="w-10 h-1 bg-black/10 dark:bg-white/15 rounded-full mx-auto -mb-2" />
                  <AqiRadar
                    metrics={metrics}
                    inversion={inversion}
                    onOpenReportModal={() => setIsReportModalOpen(true)}
                    onImproveLocation={handleManualRefresh}
                  />
                  <InversionTimeline inversion={inversion} />
                </section>
              )}
            </div>
          )}

          {activeTab === 'inversion' && (
            <div className="animate-fadeIn">
              <InversionTimeline inversion={inversion} />
            </div>
          )}

          {activeTab === 'scheduler' && (
            <div className="animate-fadeIn">
              <FamilyScheduler
                aqiData={metrics.aqiResult}
                inversion={inversion}
                onAskAiForPlan={handleAskAiForPlan}
                selectedPersona={sharedPersona}
                onSelectPersona={setSharedPersona}
              />
            </div>
          )}

          {activeTab === 'indoor' && (
            <div className="animate-fadeIn">
              <IndoorShieldLab />
            </div>
          )}

          {activeTab === 'impact' && (
            <div className="animate-fadeIn">
              <DirectImpactLedger currentPm25={metrics.pm25} />
            </div>
          )}

          {activeTab === 'copilot' && (
            <div className="animate-fadeIn">
              <GeminiCoPilot
                aqiData={metrics.aqiResult}
                inversion={inversion}
                locationName={metrics.locationName}
                selectedPersona={sharedPersona}
                onSelectPersona={setSharedPersona}
              />
            </div>
          )}
        </main>
      </div>

      {/* Citizen Report Modal */}
      <CitizenReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        currentLocationName={currentLocation.name}
      />

      {/* Apple Minimalist Footer */}
      <footer className="mt-auto border-t border-black/[0.05] dark:border-white/[0.06] py-6 text-xs text-slate-400 dark:text-zinc-500">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-700 dark:text-zinc-300">AeroGuard AI</span>
            <span>·</span>
            <span>Atmospheric boundary layer standard</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-slate-400 text-[11px]">
            <span>Open-Meteo Air Telemetry</span>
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
