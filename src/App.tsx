import { useCallback, useEffect, useRef, useState } from 'react';
import { LocationBar } from './components/LocationBar';
import { LivingStatusCapsule } from './components/LivingStatusCapsule';
import { TodayCard, DetailCards } from './components/BentoCards';
import { CitizenReportModal } from './components/CitizenReportModal';
import { AqiRadar } from './components/AqiRadar';
import { InversionTimeline } from './components/InversionTimeline';
import { NeighbourhoodCard, type Nearby } from './components/NeighbourhoodCard';
import { PlantVoice } from './components/PlantVoice';
import type { LivePayload, Place } from './types';
import { toReading } from './utils/airReading';
import { heatForecast } from './utils/forecastBars';
import { mixingForecast } from './utils/forecastBars';
import { buildHeatDay, isExtremeHeat } from './utils/heat';
import { buildSchedule } from './utils/mixingWindows';
import { offlinePayload } from './utils/offlineFallback';
import { gpsPlace, ipPlace, FALLBACK_PLACE } from './utils/locate';
import { canReplace, type PlaceSource } from './utils/placePriority';
import { REGIME } from './utils/plantRegime';
import { seasonInfo } from './utils/season';

const PLANT_READY_TIMEOUT_MS = 8000;
const DEFAULT_BACKDROP = '#fcfcfd';
const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const CURRENT_MONTH = new Date().getMonth();

interface Live {
  payload: LivePayload;
  source: string;
  name: string;
  placeSource?: Place['source'];
}

function pickForecast(p: LivePayload, aqi: number) {
  const { localHour, temp, feelsLike } = p.atmosphere;
  const heat = isExtremeHeat(temp, feelsLike ?? temp) ? buildHeatDay(p.hourlyFeelsLike ?? [], localHour) : null;
  if (heat) return heatForecast(heat);
  const schedule = buildSchedule(p.mixingHeights, localHour);
  return schedule ? mixingForecast(schedule, aqi) : null;
}

const COLD_NIGHT_C = 15;
const HEAT_HEADLINE_MAX_AQI = 150;

function hasColdNights(p: LivePayload): boolean {
  const feels = (p.hourlyFeelsLike ?? []).filter((v): v is number => v != null);
  return feels.length === 0 || Math.min(...feels) <= COLD_NIGHT_C;
}

async function fetchLive(place: Place): Promise<LivePayload | null> {
  try {
    const res = await fetch(`/api/weather/live?lat=${place.lat}&lon=${place.lon}&name=${encodeURIComponent(place.name)}`);
    return res.ok ? ((await res.json()) as LivePayload) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [place, setPlaceState] = useState<Place | null>(null);
  const [live, setLive] = useState<Live | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [nearby, setNearby] = useState<Nearby | null>(null);
  const [plantReady, setPlantReady] = useState(false);
  const [backdrop, setBackdrop] = useState(DEFAULT_BACKDROP);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const ready = live !== null || loadFailed;
  const winter = place ? seasonInfo(place.lat, place.lon, CURRENT_MONTH).winter : false;
  const regimeIndex = live?.payload.plantState.regimeIndex ?? 1;

  const setPlace = useCallback((next: Place) => {
    setPlaceState(next);
    setLoadFailed(false);
    setIsLoading(true);
    setNearby(null);
  }, []);

  const loadNearby = useCallback((p: Place | null) => {
    if (!p) return;
    fetch(`/api/community/nearby?lat=${p.lat}&lon=${p.lon}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setNearby)
      .catch(() => setNearby(null));
  }, []);

  const sourceRef = useRef<PlaceSource | null>(null);
  const applyPlace = useCallback((next: Place, source: PlaceSource) => {
    if (!canReplace(sourceRef.current, source)) return;
    sourceRef.current = source;
    setPlace(next);
  }, [setPlace]);

  useEffect(() => {
    ipPlace().then((p) => applyPlace(p ?? { ...FALLBACK_PLACE, source: 'ip' }, 'ip'));
    gpsPlace().then((p) => p && applyPlace(p, 'gps'));
  }, [applyPlace]);

  useEffect(() => {
    if (!place) return;
    let cancelled = false;
    loadNearby(place);
    fetchLive(place).then((server) => {
      if (cancelled) return;
      const payload = server ?? offlinePayload(place);
      setLive(payload ? { payload, source: server?.insightSource ?? 'rules', name: place.name, placeSource: place.source } : null);
      setLoadFailed(!payload);
      setIsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [place, loadNearby]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== iframeRef.current?.contentWindow) return;
      if (e.data?.type === 'PLANT_READY') setPlantReady(true);
      if (e.data?.type === 'REGIME_BG' && HEX_COLOR.test(e.data.bg)) setBackdrop(e.data.bg);
    };
    window.addEventListener('message', onMessage);
    const fallback = setTimeout(() => setPlantReady(true), PLANT_READY_TIMEOUT_MS);
    return () => {
      window.removeEventListener('message', onMessage);
      clearTimeout(fallback);
    };
  }, []);

  useEffect(() => {
    document.body.style.backgroundColor = backdrop;
  }, [backdrop]);

  const syncPlant = useCallback(() => {
    iframeRef.current?.contentWindow?.postMessage({ type: 'SET_REGIME', regimeIndex }, '*');
  }, [regimeIndex]);

  useEffect(syncPlant, [syncPlant]);

  const reading = live ? toReading(live.payload) : null;
  const forecast = live && reading ? pickForecast(live.payload, reading.aqi) : null;
  const extremeHeat = !!live && !!reading && reading.aqi <= HEAT_HEADLINE_MAX_AQI && isExtremeHeat(live.payload.atmosphere.temp, live.payload.atmosphere.feelsLike ?? live.payload.atmosphere.temp);

  return (
    <div
      aria-busy={!ready}
      style={{ backgroundColor: backdrop }}
      className={`min-h-screen text-zinc-800 dark:text-zinc-100 pb-20 transition-[opacity,background-color] duration-700 ${ready ? 'opacity-100' : 'opacity-0'}`}
    >
      <header className="sticky top-0 z-30 pt-3 pb-2 px-4 backdrop-blur-md bg-white/40 dark:bg-zinc-900/70 border-b border-black/[0.04] dark:border-white/[0.04]">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div className="font-bold text-sm tracking-tight text-zinc-900 dark:text-white shrink-0">Verdair</div>
          <LocationBar currentLocationName={place?.name ?? 'Finding your location\u2026'} onSelectLocation={(p) => applyPlace(p, 'user')} />
        </div>
      </header>

      <main className="max-w-4xl mx-auto flex flex-col items-center">
        <PlantVoice location={place}>
          <div
            className={`w-full h-[360px] sm:h-[400px] relative overflow-hidden flex items-center justify-center transition-opacity duration-700 ${plantReady ? 'opacity-100' : 'opacity-0'} [mask-image:linear-gradient(to_bottom,black_70%,transparent_100%),radial-gradient(ellipse_at_center,black_55%,transparent_100%)] [mask-composite:intersect]`}
          >
            <iframe
              ref={iframeRef}
              src="/weather-plant-lab.html?embed=1"
              title="Living plant showing today's air quality"
              onLoad={syncPlant}
              className="w-full h-full border-none pointer-events-auto"
            />
          </div>
        </PlantVoice>

        {live && reading ? (
          <>
            <LivingStatusCapsule
              plantState={live.payload.plantState}
              aqi={reading.aqi}
              temp={reading.temp}
              observedAt={live.payload.atmosphere.observedAt}
              isLoading={isLoading}
              locationName={live.name}
              locationNote={live.placeSource === 'gps' ? 'your GPS location' : live.placeSource === 'ip' ? 'approximate, from your network' : undefined}
              condition={live.payload.atmosphere.condition}
              feelsLike={live.payload.atmosphere.feelsLike}
              headline={extremeHeat ? { label: 'Extreme heat', tone: 'bad' } : undefined}
            />
            <TodayCard routine={live.payload.recommendations.routine} fog={live.payload.fog} />

            <div className="w-full max-w-xl mx-auto mt-8 px-4 flex flex-col items-center">
              <button
                type="button"
                onClick={() => setShowDetails((v) => !v)}
                aria-expanded={showDetails}
                aria-controls="details-panel"
                className="px-4 py-2.5 rounded-full text-sm font-semibold text-zinc-800 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                {showDetails ? 'Hide details' : 'Show details'}
              </button>
            </div>

            {showDetails && (
              <div id="details-panel" className="w-full max-w-xl mt-4 px-4 flex flex-col gap-3">
                <DetailCards indoorHacks={live.payload.recommendations.indoorHacks} impactLedger={live.payload.recommendations.impactLedger} winter={winter} />
                <AqiRadar reading={reading} />
                <NeighbourhoodCard nearby={nearby} onReport={() => setIsReportOpen(true)} />
                {forecast && <InversionTimeline key={live.name} forecast={forecast} winterNote={winter && reading.aqi > 100 && live.payload.plantState.regimeIndex !== REGIME.DUST && hasColdNights(live.payload)} />}
                <p className="text-xs text-zinc-600 dark:text-zinc-400 text-center">
                  Readings from Open-Meteo. Advice is {live.source === 'rules' ? 'rule-based' : 'written by AI'}.
                </p>
              </div>
            )}
          </>
        ) : (
          <div role="status" className={loadFailed ? 'mt-8 px-4 text-center max-w-xl' : 'sr-only'}>
            <p className="text-lg text-zinc-800 dark:text-zinc-100">{loadFailed ? `Live air data isn't available for ${place?.name ?? 'this place'} right now.` : 'Reading the air around you'}</p>
            {loadFailed && place && (
              <button type="button" onClick={() => setPlace({ ...place })} className="mt-3 px-4 py-2 rounded-full text-sm font-semibold bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500">
                Try again
              </button>
            )}
          </div>
        )}
      </main>

      <CitizenReportModal
        key={place ? `${place.lat},${place.lon}` : 'none'}
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        currentLocationName={place?.name ?? ''}
        coords={place ? { lat: place.lat, lon: place.lon } : null}
        onSubmitted={() => loadNearby(place)}
      />
    </div>
  );
}
