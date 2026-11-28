import { useCallback, useEffect, useRef, useState } from 'react';

const PLANT_READY_TIMEOUT_MS = 8000;
const DEFAULT_BACKDROP = '#fcfcfd';
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** Drives the 3D plant iframe. Nothing is sent until real weather is known, so the plant never shows a made-up scene. */
export function usePlantFrame(regimeIndex: number | null) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [plantReady, setPlantReady] = useState(false);
  const [backdrop, setBackdrop] = useState(DEFAULT_BACKDROP);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== iframeRef.current?.contentWindow) return;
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
    if (regimeIndex === null) return;
    iframeRef.current?.contentWindow?.postMessage({ type: 'SET_REGIME', regimeIndex }, window.location.origin);
  }, [regimeIndex]);

  useEffect(syncPlant, [syncPlant]);

  return { iframeRef, plantReady, backdrop, syncPlant };
}
