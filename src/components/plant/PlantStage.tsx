import { useEffect, useState, type RefObject } from 'react';

interface Props {
  iframeRef: RefObject<HTMLIFrameElement | null>;
  /** Fades the plant in when true. */
  isVisible: boolean;
  /** Starts loading the 3D plant. The page waits until its content has been painted. */
  shouldLoad: boolean;
  onLoad: () => void;
}

const PLANT_SRC = '/weather-plant-lab.html?embed=1';
const FADE_MASK =
  '[mask-image:linear-gradient(to_bottom,black_70%,transparent_100%),radial-gradient(ellipse_at_center,black_55%,transparent_100%)] [mask-composite:intersect]';
const STAGE =
  'w-full h-[360px] sm:h-[400px] relative overflow-hidden flex items-center justify-center transition-opacity duration-700';

/** The plant uses the same thread as the page, so it starts one frame after the content is on screen. */
function useAfterPaint(shouldStart: boolean): boolean {
  const [hasPainted, setHasPainted] = useState(false);

  useEffect(() => {
    if (!shouldStart) return;
    let timer: ReturnType<typeof setTimeout>;
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(() => setHasPainted(true), 0);
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [shouldStart]);

  return hasPainted;
}

export function PlantStage({ iframeRef, isVisible, shouldLoad, onLoad }: Props) {
  const hasPainted = useAfterPaint(shouldLoad);
  const opacity = isVisible ? 'opacity-100' : 'opacity-0';

  return (
    <div className={`${STAGE} ${opacity} ${FADE_MASK}`}>
      <iframe
        ref={iframeRef}
        src={hasPainted ? PLANT_SRC : undefined}
        title="Living plant showing today's air quality"
        onLoad={onLoad}
        className="w-full h-full border-none pointer-events-auto"
      />
    </div>
  );
}
