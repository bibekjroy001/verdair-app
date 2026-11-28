import { useEffect, useState, type RefObject } from 'react';

interface Props {
  iframeRef: RefObject<HTMLIFrameElement | null>;
  /** Fade the plant in. */
  ready: boolean;
  /** Begin loading the 3D plant. Held back until the page content has painted. */
  start: boolean;
  onLoad: () => void;
}

const PLANT_SRC = '/weather-plant-lab.html?embed=1';
const FADE_MASK = '[mask-image:linear-gradient(to_bottom,black_70%,transparent_100%),radial-gradient(ellipse_at_center,black_55%,transparent_100%)] [mask-composite:intersect]';

/** The plant shares the page's main thread, so it starts one frame after the content is on screen. */
function useAfterPaint(start: boolean): boolean {
  const [go, setGo] = useState(false);
  useEffect(() => {
    if (!start) return;
    let timer: ReturnType<typeof setTimeout>;
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(() => setGo(true), 0);
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [start]);
  return go;
}

export function PlantStage({ iframeRef, ready, start, onLoad }: Props) {
  const go = useAfterPaint(start);
  return (
    <div className={`w-full h-[360px] sm:h-[400px] relative overflow-hidden flex items-center justify-center transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-0'} ${FADE_MASK}`}>
      <iframe
        ref={iframeRef}
        src={go ? PLANT_SRC : undefined}
        title="Living plant showing today's air quality"
        onLoad={onLoad}
        className="w-full h-full border-none pointer-events-auto"
      />
    </div>
  );
}
