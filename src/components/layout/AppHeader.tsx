import type { Place } from '../../../shared/types.ts';
import { LocationBar } from '../location/LocationBar.tsx';
import { AccessibilityControls } from './AccessibilityControls.tsx';

interface Props {
  placeName: string;
  onSelectPlace: (place: Place) => void;
}

export function AppHeader({ placeName, onSelectPlace }: Props) {
  return (
    <header className="sm:sticky top-0 z-30 pt-3 pb-2 px-4 backdrop-blur-md bg-white/85 border-b border-black/[0.04]">
      <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
        <div className="font-bold text-sm tracking-tight text-zinc-900 shrink-0">Verdair</div>
        <LocationBar currentLocationName={placeName} onSelectLocation={onSelectPlace} />
      </div>
      <AccessibilityControls />
    </header>
  );
}
