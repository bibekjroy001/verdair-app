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
    <div className={`min-h-screen ${isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-900 text-slate-100'} flex flex-col`}>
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
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-800">
          <button
            onClick={() => setActiveTab('inversion')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 shrink-0 ${
              activeTab === 'inversion'
                ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 hover:bg-slate-900'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Atmospheric Inversion Radar</span>
          </button>

          <button
            onClick={() => setActiveTab('scheduler')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 shrink-0 ${
              activeTab === 'scheduler'
                ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 hover:bg-slate-900'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Persona Smog Routine</span>
          </button>

          <button
            onClick={() => setActiveTab('indoor')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 shrink-0 ${
              activeTab === 'indoor'
                ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 hover:bg-slate-900'
            }`}
          >
            <Box className="w-4 h-4" />
            <span>Indoor Shield & Corsi-Rosenthal</span>
          </button>

          <button
            onClick={() => setActiveTab('impact')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 shrink-0 ${
              activeTab === 'impact'
                ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 hover:bg-slate-900'
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>Bio-Dosimetry & Impact</span>
          </button>

          <button
            onClick={() => setActiveTab('copilot')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 shrink-0 ${
              activeTab === 'copilot'
                ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 hover:bg-slate-900'
            }`}
          >
            <Bot className="w-4 h-4" />
            <span>AeroGuard AI Co-Pilot</span>
          </button>
        </div>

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
      <footer className="mt-auto border-t border-slate-800 bg-slate-950/90 py-6 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-300 font-mono">AeroGuard AI</span>
            <span>•</span>
            <span>Urban Air Quality & Inversion Defense MVP</span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
            <span>CPCB National Air Quality Index (NAQI) Standard</span>
            <span>•</span>
            <span>Open-Meteo Keyless Telemetry</span>
            <span>•</span>
            <span>Corsi-Rosenthal Foundation Physics</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
