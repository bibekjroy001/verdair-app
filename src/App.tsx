import { AppHeader } from './components/layout/AppHeader.tsx';
import { PlantStage } from './components/plant/PlantStage.tsx';
import { PlantVoice } from './components/plant/PlantVoice.tsx';
import { ReportDialog } from './components/report/ReportDialog.tsx';
import { LiveContent } from './components/status/LiveContent.tsx';
import { useAppState, type AppState } from './hooks/useAppState.ts';

const PAGE = 'min-h-screen text-zinc-800 pb-20 transition-[background-color] duration-700';
const MAIN = 'max-w-4xl mx-auto flex flex-col items-center focus:outline-none';
const SKIP_LINK =
  'sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:inline-flex focus:items-center focus:min-h-11 focus:px-4 focus:rounded-full focus:bg-zinc-900 focus:text-white focus:text-sm focus:font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500';
const LOCATING_TEXT = 'Finding your location\u2026';

function PlantScene({ app }: { app: AppState }) {
  return (
    <PlantVoice location={app.place}>
      <PlantStage
        iframeRef={app.plant.iframeRef}
        isVisible={app.plant.isPlantReady && app.live !== null}
        shouldLoad={app.isReady}
        onLoad={app.plant.syncPlant}
      />
    </PlantVoice>
  );
}

function ReportPanel({ app }: { app: AppState }) {
  if (!app.isReportOpen) return null;
  return (
    <ReportDialog
      place={app.place}
      categories={app.nearby?.categories ?? []}
      onClose={app.closeReport}
      onSubmitted={app.reloadNearby}
    />
  );
}

export default function App() {
  const app = useAppState();

  return (
    <div aria-busy={!app.isReady} style={{ backgroundColor: app.plant.backdrop }} className={PAGE}>
      <a href="#main" className={SKIP_LINK}>
        Skip to main content
      </a>
      <AppHeader placeName={app.place?.name ?? LOCATING_TEXT} onSelectPlace={app.chooseByUser} />
      <main id="main" tabIndex={-1} className={MAIN}>
        <PlantScene app={app} />
        <LiveContent
          live={app.live}
          isLoading={app.isLoading}
          failure={app.failure}
          place={app.place}
          nearby={app.nearby}
          onRetry={app.retry}
          onReport={app.openReport}
        />
      </main>
      <ReportPanel app={app} />
    </div>
  );
}
