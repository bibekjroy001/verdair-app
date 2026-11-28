import { lazy, Suspense, useState } from 'react';
import { LocationBar } from './components/LocationBar';
import { LivingStatusCapsule } from './components/LivingStatusCapsule';
import { TodayCard } from './components/BentoCards';
import { DetailsPanel } from './components/DetailsPanel';
import { LoadStatus } from './components/LoadStatus';
import { PlantStage } from './components/PlantStage';
import { PlantVoice } from './components/PlantVoice';
import { useLiveAir } from './hooks/useLiveAir';
import { useNearby } from './hooks/useNearby';
import { usePlace } from './hooks/usePlace';
import { usePlantFrame } from './hooks/usePlantFrame';
import { toReading } from './utils/airReading';
import { isHeatHeadline } from './utils/dayView';
import { seasonInfo } from './utils/season';

const CitizenReportModal = lazy(() => import('./components/CitizenReportModal').then((m) => ({ default: m.CitizenReportModal })));

const CURRENT_MONTH = new Date().getMonth();

const locationNote = (source?: string) => (source === 'gps' ? 'your GPS location' : source === 'ip' ? 'approximate, from your network' : undefined);

export default function App() {
  const { place, choose, retry } = usePlace();
  const { live, isLoading, loadFailed } = useLiveAir(place);
  const { nearby, reload: reloadNearby } = useNearby(place);
  const { iframeRef, plantReady, backdrop, syncPlant } = usePlantFrame(live?.payload.plantState.regimeIndex ?? null);
  const [isReportOpen, setIsReportOpen] = useState(false);

  const ready = live !== null || loadFailed;
  const winter = place ? seasonInfo(place.lat, place.lon, CURRENT_MONTH).winter : false;
  const reading = live ? toReading(live.payload) : null;

  return (
    <div
      aria-busy={!ready}
      style={{ backgroundColor: backdrop }}
      className="min-h-screen text-zinc-800 dark:text-zinc-100 pb-20 transition-[background-color] duration-700"
    >
      <header className="sticky top-0 z-30 pt-3 pb-2 px-4 backdrop-blur-md bg-white/40 dark:bg-zinc-900/70 border-b border-black/[0.04] dark:border-white/[0.04]">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div className="font-bold text-sm tracking-tight text-zinc-900 dark:text-white shrink-0">Verdair</div>
          <LocationBar currentLocationName={place?.name ?? 'Finding your location\u2026'} onSelectLocation={(p) => choose(p, 'user')} />
        </div>
      </header>

      <main className="max-w-4xl mx-auto flex flex-col items-center">
        <PlantVoice location={place}>
          <PlantStage iframeRef={iframeRef} ready={plantReady && live !== null} start={ready} onLoad={syncPlant} />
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
              locationNote={locationNote(live.placeSource)}
              condition={live.payload.atmosphere.condition}
              feelsLike={live.payload.atmosphere.feelsLike}
              headline={isHeatHeadline(live.payload, reading.aqi) ? { label: 'Extreme heat', tone: 'bad' } : undefined}
            />
            <TodayCard routine={live.payload.recommendations.routine} fog={live.payload.fog} />
            <DetailsPanel live={live} reading={reading} winter={winter} nearby={nearby} onReport={() => setIsReportOpen(true)} />
          </>
        ) : (
          <LoadStatus failed={loadFailed} placeName={place?.name} onRetry={place ? retry : undefined} />
        )}
      </main>

      {isReportOpen && (
        <Suspense fallback={null}>
          <CitizenReportModal
            key={place ? `${place.lat},${place.lon}` : 'none'}
            isOpen
            onClose={() => setIsReportOpen(false)}
            currentLocationName={place?.name ?? ''}
            coords={place ? { lat: place.lat, lon: place.lon } : null}
            onSubmitted={reloadNearby}
          />
        </Suspense>
      )}
    </div>
  );
}
