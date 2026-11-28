import { useState, useEffect, useCallback, useRef } from 'react';
import { LocationBar } from './components/LocationBar';
import { LivingStatusCapsule, type PlantStatePayload } from './components/LivingStatusCapsule';
import { TodayCard, DetailCards } from './components/BentoCards';
import { CitizenReportModal } from './components/CitizenReportModal';
import { AqiRadar } from './components/AqiRadar';
import { NeighbourhoodCard, type Nearby } from './components/NeighbourhoodCard';
import { seasonInfo } from './utils/season';
import { PlantVoice } from './components/PlantVoice';
import { InversionTimeline } from './components/InversionTimeline';
import { PRESET_LOCATIONS, getRealisticMockFallback, type AirQualityMetrics } from './services/openMeteoService';
import { computeDiurnalBoundaryLayer, type InversionAnalysis } from './utils/inversionEngine';
import { findPresetMatch } from './utils/locationMatch';
import { getRoutineAdvice } from './utils/airQualityAdvice';

const PRESETS_DIRECT: Record<string, { name: string; country: string; lat: number; lon: number; aqi: number; pm25: number; pm10: number; no2: number; temp: number; humidity: number; wind: number; regime: string; regimeIdx: number; sentence: string; action: string; mood: string }> = {
  delhi: { name: 'New Delhi', country: 'India', lat: 28.6139, lon: 77.2090, aqi: 364, pm25: 203, pm10: 210, no2: 60, temp: 19, humidity: 72, wind: 4, regime: 'Morning Smog', regimeIdx: 0, sentence: 'Smoke and dust are stuck close to the ground. My leaves feel heavy and sooty.', action: 'Keep windows sealed', mood: '#ef4444' },
  honolulu: { name: 'Honolulu', country: 'United States', lat: 21.3069, lon: -157.8583, aqi: 18, pm25: 7, pm10: 12, no2: 8, temp: 26, humidity: 55, wind: 14, regime: 'Clear Breeze', regimeIdx: 1, sentence: 'Ocean breezes keep the air clean. My leaves feel great.', action: 'Open a window', mood: '#22c55e' },
  london: { name: 'London', country: 'United Kingdom', lat: 51.5074, lon: -0.1278, aqi: 24, pm25: 11, pm10: 18, no2: 15, temp: 9, humidity: 68, wind: 12, regime: 'Clear Breeze', regimeIdx: 1, sentence: 'Fresh sea air is moving through. The air is clean.', action: 'Open a window', mood: '#22c55e' },
  saltlakecity: { name: 'Salt Lake City', country: 'United States', lat: 40.7608, lon: -111.8910, aqi: 78, pm25: 26, pm10: 42, no2: 28, temp: 2, humidity: 60, wind: 6, regime: 'Freezing Frost', regimeIdx: 6, sentence: 'Freezing air has frosted my leaves. The air itself is fairly clean.', action: 'Keep rooms warm', mood: '#38bdf8' },
  beijing: { name: 'Beijing', country: 'China', lat: 39.9042, lon: 116.4074, aqi: 115, pm25: 48, pm10: 85, no2: 42, temp: 6, humidity: 45, wind: 8, regime: 'Smoky Haze', regimeIdx: 3, sentence: 'A haze of fine dust is hanging in the air today.', action: 'Run air purifier', mood: '#f59e0b' },
};

export default function App() {
  const [location, setLocation] = useState<{ name: string; lat: number; lon: number } | null>(null);
  const [hasData, setHasData] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [insightSource, setInsightSource] = useState('rules');
  const [isLoading, setIsLoading] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [nearby, setNearby] = useState<Nearby | null>(null);
  const winter = location ? seasonInfo(location.lat, location.lon, new Date().getMonth()).winter : false;

  const loadNearby = useCallback((loc: { lat: number; lon: number } | null) => {
    if (!loc) return;
    fetch(`/api/community/nearby?lat=${loc.lat}&lon=${loc.lon}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setNearby(d))
      .catch(() => setNearby(null));
  }, []);

  useEffect(() => {
    setNearby(null);
    loadNearby(location);
  }, [location, loadNearby]);

  const [metrics, setMetrics] = useState<AirQualityMetrics>(() => getRealisticMockFallback(PRESET_LOCATIONS[0]));
  const [inversion, setInversion] = useState<InversionAnalysis>(() => computeDiurnalBoundaryLayer(metrics.aqiResult.aqi));

  const [plantState, setPlantState] = useState<PlantStatePayload>({
    droop: 0.75,
    turgor: 35,
    sootOpacity: 0.72,
    wetness: 0,
    frost: 0,
    leafColor: '#8a6828',
    windSpeed: 4,
    regimeName: 'Morning Smog',
    regimeIndex: 0,
    sentence: 'Smoke and dust are stuck close to the ground. My leaves feel heavy and sooty.',
    actionPill: 'Keep windows sealed',
    moodColor: '#ef4444',
  });

  const [recommendations, setRecommendations] = useState({
    routine: getRoutineAdvice({ aqi: metrics.aqiResult.aqi, isTrap: true }),
    indoorHacks: {
      crBoxTargetAch: 6.5,
      clearanceMinutes: 11,
      dampMopping: 'Wipe floors with wet microfiber; avoid dry brooms that resuspend ash.',
      exhaustTiming: 'Run kitchen fan 1 min before lighting stove to cut NO2 spike.',
    },
    impactLedger: {
      pm25SparedUg: 346,
      cigarettesAvoided: 3.68,
      explanation: 'Calculated using personal inhaled mass and Berkeley Earth clinical cigarette equivalent.',
    },
  });

  const loadData = useCallback(async (loc: { name: string; lat: number; lon: number }) => {
    setIsLoading(true);

    // Check direct match in client presets for instant zero-latency resilience
    const presetMatch = findPresetMatch(Object.values(PRESETS_DIRECT), loc);

    let serverData: any = null;
    try {
      const res = await fetch(`/api/weather/live?lat=${loc.lat}&lon=${loc.lon}&name=${encodeURIComponent(loc.name)}`);
      if (res.ok) {
        serverData = await res.json();
      }
    } catch {
      // Server offline; fallback seamlessly
    }

    const data = serverData || (presetMatch ? {
      cpcbAqi: presetMatch.aqi,
      plantState: {
        droop: presetMatch.aqi > 250 ? 0.75 : presetMatch.regimeIdx === 6 ? 0.25 : -0.18,
        turgor: presetMatch.aqi > 250 ? 35 : 96,
        sootOpacity: presetMatch.aqi > 250 ? 0.72 : 0,
        wetness: 0,
        frost: presetMatch.regimeIdx === 6 ? 0.85 : 0,
        leafColor: presetMatch.aqi > 250 ? '#8a6828' : presetMatch.regimeIdx === 6 ? '#2d6a4f' : '#2ca854',
        windSpeed: presetMatch.wind,
        regimeName: presetMatch.regime,
        regimeIndex: presetMatch.regimeIdx,
        sentence: presetMatch.sentence,
        actionPill: presetMatch.action,
        moodColor: presetMatch.mood,
      },
      atmosphere: { pm25: presetMatch.pm25, pm10: presetMatch.pm10, no2: presetMatch.no2, temp: presetMatch.temp, humidity: presetMatch.humidity, windSpeed: presetMatch.wind },
      recommendations: {
        routine: getRoutineAdvice({ aqi: presetMatch.aqi }),
        indoorHacks: {
          crBoxTargetAch: Math.max(2.5, Math.min(6.5, presetMatch.aqi / 50)),
          clearanceMinutes: Math.round(26 * (150 / Math.max(80, presetMatch.aqi))),
          dampMopping: presetMatch.aqi > 200 ? 'Wipe floors with wet microfiber; avoid dry brooms.' : 'Normal cleaning routine.',
          exhaustTiming: 'Run kitchen fan 1 min before lighting stove.',
        },
        impactLedger: {
          pm25SparedUg: Math.round(presetMatch.pm25 * 1.8 * 0.95),
          cigarettesAvoided: Number((presetMatch.pm25 / 22 * 0.4).toFixed(2)),
          explanation: 'Calculated using personal inhaled mass and Berkeley Earth clinical cigarette equivalent.',
        },
      },
    } : null);

    if (data?.plantState) {
      setPlantState(data.plantState);
      const aqiVal = data.cpcbAqi || 100;
      if (data.recommendations) setRecommendations(data.recommendations);
      setInsightSource(serverData?.insightSource ?? 'rules');
      setUpdatedAt(new Date());
      if (data.atmosphere) {
        const m = getRealisticMockFallback({ id: 'active', name: loc.name, country: '', latitude: loc.lat, longitude: loc.lon, typicalBasinTrap: '' });
        m.pm25 = data.atmosphere.pm25;
        m.pm10 = data.atmosphere.pm10;
        m.no2 = data.atmosphere.no2;
        m.temperature = data.atmosphere.temp;
        m.humidity = data.atmosphere.humidity;
        m.aqiResult.aqi = aqiVal;
        setMetrics(m);
        setInversion(computeDiurnalBoundaryLayer(aqiVal));
      }

      // Sync 3D plant iframe with server regime index
      if (iframeRef.current?.contentWindow && typeof data.plantState.regimeIndex === 'number') {
        iframeRef.current.contentWindow.postMessage(
          { type: 'SET_REGIME', regimeIndex: data.plantState.regimeIndex },
          '*'
        );
      }
    }
    setIsLoading(false);
    setHasData(true);
  }, []);

  useEffect(() => {
    if (location) loadData(location);
  }, [location, loadData]);

  useEffect(() => {
    const fallback = { name: 'New Delhi', lat: 28.6139, lon: 77.2090 };
    fetch('/api/location/resolve', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setLocation(d?.location?.lat != null ? { name: d.location.name, lat: d.location.lat, lon: d.location.lon } : fallback))
      .catch(() => setLocation(fallback));
  }, []);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [plantReady, setPlantReady] = useState(false);
  const ready = plantReady && hasData;

  useEffect(() => {
    const onMsg = (e: MessageEvent) => e.data?.type === 'PLANT_READY' && setPlantReady(true);
    window.addEventListener('message', onMsg);
    const fallback = setTimeout(() => setPlantReady(true), 8000);
    return () => {
      window.removeEventListener('message', onMsg);
      clearTimeout(fallback);
    };
  }, []);

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage({ type: 'SET_REGIME', regimeIndex: plantState.regimeIndex ?? 1 }, '*');
  }, [plantState.regimeIndex]);

  return (
    <div aria-busy={!ready} className={`min-h-screen bg-[#fcfcfd] dark:bg-[#0c0d0e] text-zinc-800 dark:text-zinc-100 pb-20 transition-opacity duration-500 ${ready ? 'opacity-100' : 'opacity-0'}`}>
      {/* Top Header with Location Bar */}
      <header className="sticky top-0 z-30 pt-3 pb-2 px-4 backdrop-blur-md bg-white/70 dark:bg-zinc-900/70 border-b border-black/[0.04] dark:border-white/[0.04]">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div className="font-bold text-sm tracking-tight text-zinc-900 dark:text-white shrink-0">
            AeroGuard
          </div>
          <LocationBar
            currentLocationName={location?.name ?? 'Finding your location…'}
            onSelectLocation={setLocation}
          />
        </div>
      </header>

      {/* Main 3D Botanical Sentinel Display */}
      <main className="max-w-4xl mx-auto flex flex-col items-center">
        {/* Living 3D Plant Frame (Chromeless Embed) */}
        <PlantVoice location={location}>
        <div className="w-full h-[360px] sm:h-[400px] relative overflow-hidden flex items-center justify-center [mask-image:radial-gradient(ellipse_at_center,black_55%,transparent_100%)]">
          <iframe
            ref={iframeRef}
            src="/weather-plant-lab.html?embed=1"
            title="Living plant showing today's air quality"
            onLoad={() => iframeRef.current?.contentWindow?.postMessage({ type: 'SET_REGIME', regimeIndex: plantState.regimeIndex ?? 1 }, '*')}
            className="w-full h-full border-none pointer-events-auto"
          />
        </div>
        </PlantVoice>

        {!hasData ? (
          <p role="status" className="sr-only">Reading the air around you…</p>
        ) : (
          <>
            <LivingStatusCapsule
              plantState={plantState}
              aqi={metrics.aqiResult.aqi}
              temp={metrics.temperature}
              updatedAt={updatedAt}
              isLoading={isLoading}
              locationName={location?.name ?? ''}
            />
            <TodayCard routine={recommendations.routine} />

            <div className="w-full max-w-xl mx-auto mt-8 px-4 flex flex-col items-center">
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                aria-expanded={showAdvanced}
                aria-controls="details-panel"
                className="px-4 py-2.5 rounded-full text-sm font-semibold text-zinc-800 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                {showAdvanced ? 'Hide details' : 'Show details'}
              </button>
            </div>

            {showAdvanced && (
              <div id="details-panel" className="w-full max-w-xl mt-4 px-4 flex flex-col gap-3">
                <DetailCards indoorHacks={recommendations.indoorHacks} impactLedger={recommendations.impactLedger} winter={winter} />
                <AqiRadar metrics={metrics} />
                <NeighbourhoodCard nearby={nearby} onReport={() => setIsReportModalOpen(true)} />
                <InversionTimeline inversion={inversion} aqi={metrics.aqiResult.aqi} winter={winter} />
                <p className="text-xs text-zinc-600 dark:text-zinc-400 text-center">
                  Readings from Open-Meteo. Advice is {insightSource === 'rules' ? 'rule-based' : 'written by AI'}.
                </p>
              </div>
            )}
          </>
        )}
      </main>

      {/* Citizen Smoke Incident Modal */}
      <CitizenReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        currentLocationName={location?.name ?? ''}
        coords={location ? { lat: location.lat, lon: location.lon } : null}
        onSubmitted={() => loadNearby(location)}
      />
    </div>
  );
}
