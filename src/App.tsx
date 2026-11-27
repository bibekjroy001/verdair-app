import { useState, useEffect, useCallback } from 'react';
import { Navbar } from './components/Navbar';
import { AqiRadar } from './components/AqiRadar';
import { InversionTimeline } from './components/InversionTimeline';
import { FamilyScheduler } from './components/FamilyScheduler';
import { IndoorShieldLab } from './components/IndoorShieldLab';
import { DirectImpactLedger } from './components/DirectImpactLedger';
import { CitizenReportModal } from './components/CitizenReportModal';
import { GeminiCoPilot } from './components/GeminiCoPilot';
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
} from 'lucide-react';

export function App() {
  const [currentLocation, setCurrentLocation] = useState<LocationPreset>(PRESET_LOCATIONS[0]);
  const [metrics, setMetrics] = useState<AirQualityMetrics>(() => getRealisticMockFallback(PRESET_LOCATIONS[0]));
  const [inversion, setInversion] = useState<InversionAnalysis>(() => computeDiurnalBoundaryLayer(metrics.aqiResult.aqi));
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [connectionStatus, setConnectionStatus] = useState<'live' | 'cached' | 'fallback'>('live');
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true);
  const [isReportModalOpen, setIsReportModalOpen] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'inversion' | 'scheduler' | 'indoor' | 'impact' | 'copilot'>('inversion');
  const [sharedPersona, setSharedPersona] = useState<VulnerabilityPersona>('INFANT_TODDLER');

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
    <div className={`min-h-screen ${isDarkMode ? 'bg-zinc-950 text-zinc-100' : 'bg-zinc-900 text-zinc-100'} flex flex-col font-sans selection:bg-emerald-500/20 selection:text-emerald-300`}>
      {/* Navigation & Header */}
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
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Top Hero: Live CPCB AQI Radar Card */}
        <AqiRadar
          metrics={metrics}
          inversion={inversion}
          onOpenReportModal={() => setIsReportModalOpen(true)}
        />

        {/* Tab Navigation Ribbon */}
        <nav aria-label="Feature navigation" className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-2 border-b border-zinc-800/80">
          <button
            onClick={() => setActiveTab('inversion')}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors flex items-center gap-2 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
              activeTab === 'inversion'
                ? 'bg-zinc-800 text-zinc-100 border border-zinc-700'
                : 'bg-zinc-900/60 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 border border-transparent'
            }`}
          >
            <Layers className="w-4 h-4 text-zinc-400" />
            <span>Smog & Inversion Radar</span>
          </button>

          <button
            onClick={() => setActiveTab('scheduler')}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors flex items-center gap-2 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
              activeTab === 'scheduler'
                ? 'bg-zinc-800 text-zinc-100 border border-zinc-700'
                : 'bg-zinc-900/60 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 border border-transparent'
            }`}
          >
            <Calendar className="w-4 h-4 text-zinc-400" />
            <span>Family Daily Routine</span>
          </button>

          <button
            onClick={() => setActiveTab('indoor')}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors flex items-center gap-2 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
              activeTab === 'indoor'
                ? 'bg-zinc-800 text-zinc-100 border border-zinc-700'
                : 'bg-zinc-900/60 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 border border-transparent'
            }`}
          >
            <Box className="w-4 h-4 text-zinc-400" />
            <span>Indoor Air & DIY Filter</span>
          </button>

          <button
            onClick={() => setActiveTab('impact')}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors flex items-center gap-2 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
              activeTab === 'impact'
                ? 'bg-zinc-800 text-zinc-100 border border-zinc-700'
                : 'bg-zinc-900/60 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 border border-transparent'
            }`}
          >
            <Activity className="w-4 h-4 text-zinc-400" />
            <span>Health Exposure & Savings</span>
          </button>

          <button
            onClick={() => setActiveTab('copilot')}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors flex items-center gap-2 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
              activeTab === 'copilot'
                ? 'bg-zinc-800 text-zinc-100 border border-zinc-700'
                : 'bg-zinc-900/60 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 border border-transparent'
            }`}
          >
            <Bot className="w-4 h-4 text-zinc-400" />
            <span>AI Smog Co-Pilot</span>
          </button>
        </nav>

        {/* Tab Content Panes */}
        <div>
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
        </div>
      </main>

      {/* Citizen 3-Tap Incident Reporter Modal */}
      <CitizenReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        currentLocationName={currentLocation.name}
      />

      {/* Footer */}
      <footer className="mt-auto border-t border-zinc-800/80 bg-zinc-950 py-6 text-xs text-zinc-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-zinc-300 font-mono">AeroGuard AI</span>
            <span>•</span>
            <span>Atmospheric boundary layer defense & bio-dosimetry</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400">
            <span>CPCB National Air Quality Index standard</span>
            <span>•</span>
            <span>Open-Meteo telemetry</span>
            <span>•</span>
            <span>Corsi-Rosenthal filtration model</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
