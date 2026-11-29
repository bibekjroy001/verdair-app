import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

const PLANT_READY_TIMEOUT_MS = 8000;
const DEFAULT_BACKDROP = '#fcfcfd';
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** Listens to the plant iframe: when it is ready, and which backdrop colour its weather scene wants. */
function usePlantMessages(iframeRef: RefObject<HTMLIFrameElement | null>) {
  const [isPlantReady, setPlantReady] = useState(false);
  const [backdrop, setBackdrop] = useState(DEFAULT_BACKDROP);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const isFromPlant = event.origin === window.location.origin && event.source === iframeRef.current?.contentWindow;
      if (!isFromPlant) return;
      if (event.data?.type === 'PLANT_READY') setPlantReady(true);
      if (event.data?.type === 'REGIME_BG' && HEX_COLOR.test(event.data.bg)) setBackdrop(event.data.bg);
    };
    window.addEventListener('message', onMessage);
    // The page must still show if the plant never reports in, for example when WebGL is blocked.
    const fallbackTimer = setTimeout(() => setPlantReady(true), PLANT_READY_TIMEOUT_MS);
    return () => {
      window.removeEventListener('message', onMessage);
      clearTimeout(fallbackTimer);
    };
  }, [iframeRef]);

  return { isPlantReady, backdrop };
}

/** Drives the 3D plant iframe. It gets nothing until the real weather is known, so it never shows an invented scene. */
export function usePlantFrame(regimeIndex: number | null) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const { isPlantReady, backdrop } = usePlantMessages(iframeRef);

  useEffect(() => {
    document.body.style.backgroundColor = backdrop;
  }, [backdrop]);

  const syncPlant = useCallback(() => {
    if (regimeIndex === null) return;
    iframeRef.current?.contentWindow?.postMessage({ type: 'SET_REGIME', regimeIndex }, window.location.origin);
  }, [regimeIndex]);

  useEffect(syncPlant, [syncPlant]);

  return { iframeRef, isPlantReady, backdrop, syncPlant };
}
