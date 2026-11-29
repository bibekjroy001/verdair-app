import { lazy, Suspense } from 'react';
import type { Place, ReportOption } from '../../../shared/types.ts';

const CitizenReportModal = lazy(() =>
  import('./CitizenReportModal.tsx').then((loaded) => ({ default: loaded.CitizenReportModal })),
);

interface Props {
  place: Place | null;
  categories: ReportOption[];
  onClose: () => void;
  onSubmitted: () => void;
}

/** Loads the report form only when someone asks for it. Keyed by place so nothing chosen carries over to another city. */
export function ReportDialog({ place, categories, onClose, onSubmitted }: Props) {
  return (
    <Suspense fallback={null}>
      <CitizenReportModal
        key={place ? `${place.lat},${place.lon}` : 'none'}
        isOpen
        onClose={onClose}
        currentLocationName={place?.name ?? ''}
        coords={place ? { lat: place.lat, lon: place.lon } : null}
        categories={categories}
        onSubmitted={onSubmitted}
      />
    </Suspense>
  );
}
