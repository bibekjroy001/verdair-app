import React, { useRef, useState } from 'react';
import { Mic, MicOff, Volume2, Sparkles } from 'lucide-react';
import type { AirQualityMetrics } from '../services/openMeteoService';
import type { InversionAnalysis } from '../utils/inversionEngine';
import {
  computePlantBioStatus,
  type PlantBioStatus,
  type WeatherEffectMode,
} from '../utils/plantPhysics';
import { usePlantScene, checkWebGLSupport } from './plant/usePlantScene';
import { PlantWeatherControls } from './plant/PlantWeatherControls';

export { computePlantBioStatus, type PlantBioStatus };

interface RealisticPlantProps {
  metrics: AirQualityMetrics;
  inversion: InversionAnalysis;
  isListening: boolean;
  isSpeaking: boolean;
  transcriptText: string;
  plantReplyText: string;
  onToggleMic: () => void;
}

export const RealisticPlant: React.FC<RealisticPlantProps> = ({
  metrics,
  inversion,
  isListening,
  isSpeaking,
  transcriptText,
  plantReplyText,
  onToggleMic,
}) => {
  const { aqi } = metrics.aqiResult;
  const pm25 = metrics.pm25;
  const isTrapHour = inversion.currentProfile.isMorningTrap;

  const bio = computePlantBioStatus(
    aqi,
    pm25,
    metrics.temperature,
    isTrapHour,
    metrics.humidity
  );

  const [weatherOverride, setWeatherOverride] = useState<WeatherEffectMode | 'auto'>('auto');
  const [hasWebGlError, setHasWebGlError] = useState(() => !checkWebGLSupport());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Hook 3D WebGL scene to canvas
  usePlantScene({
    canvasRef,
    bio,
    weatherOverride: weatherOverride === 'auto' ? undefined : weatherOverride,
    isListening,
    isSpeaking,
    onError: () => setHasWebGlError(true),
  });

  return (
    <div className="relative w-full max-w-2xl mx-auto flex flex-col items-center">
      {/* Ambient Atmospheric Studio Glow */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 sm:w-96 sm:h-96 rounded-full blur-3xl pointer-events-none transition-all duration-1000 -z-10 opacity-30 dark:opacity-20"
        style={{
          background:
            bio.stage === 'thriving'
              ? 'radial-gradient(circle, #34c759 0%, transparent 70%)'
              : bio.stage === 'mild_stress'
              ? 'radial-gradient(circle, #84cc16 0%, transparent 70%)'
              : bio.stage === 'stomata_clogged'
              ? 'radial-gradient(circle, #eab308 0%, transparent 70%)'
              : 'radial-gradient(circle, #f43f5e 0%, transparent 70%)',
        }}
      />

      {/* Floating Apple-grade Status Capsule */}
      <div className="flex items-center gap-2 mb-2">
        <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full backdrop-blur-xl bg-white/80 dark:bg-zinc-900/80 border border-black/[0.06] dark:border-white/[0.08] shadow-[0_2px_12px_rgba(0,0,0,0.04)] dark:shadow-[0_2px_12px_rgba(0,0,0,0.3)]">
          <span
            className={`w-2 h-2 rounded-full transition-colors duration-500 ${
              bio.stage === 'thriving'
                ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]'
                : bio.stage === 'mild_stress'
                ? 'bg-lime-500'
                : bio.stage === 'stomata_clogged'
                ? 'bg-amber-500'
                : 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)]'
            }`}
          />
          <span className="text-xs font-semibold tracking-tight text-slate-800 dark:text-zinc-200">
            Aero
          </span>
          <span className="text-[11px] text-slate-400 dark:text-zinc-500">·</span>
          <span className="text-xs text-slate-600 dark:text-zinc-300 font-medium">
            {bio.label}
          </span>
        </div>

        <div className="px-2.5 py-1.5 rounded-full backdrop-blur-xl bg-white/60 dark:bg-zinc-900/60 border border-black/[0.05] dark:border-white/[0.07] text-[11px] font-mono text-slate-600 dark:text-zinc-400">
          {bio.turgorScore}% turgor
        </div>
      </div>

      {/* Hero 3D Botanical Stage */}
      <div
        role="button"
        tabIndex={0}
        onClick={onToggleMic}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggleMic();
          }
        }}
        className="relative w-full h-80 sm:h-96 md:h-[400px] flex items-center justify-center cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/80 rounded-3xl transition-transform duration-300 select-none"
        aria-label={`Aero the 3D living plant bio-sentinel. Status: ${bio.label}. Click or tap to talk with Aero.`}
      >
        {/* Sound Wave Rings during active voice */}
        {(isListening || isSpeaking) && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span
              className={`absolute w-72 h-72 sm:w-84 sm:h-84 rounded-full opacity-25 animate-ping ${
                isSpeaking ? 'bg-blue-400' : 'bg-emerald-400'
              }`}
            />
            <span
              className={`absolute w-56 h-56 sm:w-68 sm:h-68 rounded-full opacity-35 animate-pulse ${
                isSpeaking ? 'bg-blue-500' : 'bg-emerald-500'
              }`}
            />
          </div>
        )}

        {/* 3D WebGL Canvas or High-Fidelity Botanical Fallback */}
        {!hasWebGlError ? (
          <canvas
            ref={canvasRef}
            className="w-full h-full block touch-none"
            title="Drag to inspect 3D botanical sentinel"
          />
        ) : (
          <div className="flex items-center justify-center w-full h-full">
            <svg
              viewBox="0 0 300 360"
              className="w-64 h-72 sm:w-76 sm:h-84 select-none drop-shadow-xl"
            >
              <defs>
                <linearGradient id="fallbackPot" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#f8fafc" />
                  <stop offset="50%" stopColor="#e2e8f0" />
                  <stop offset="100%" stopColor="#cbd5e1" />
                </linearGradient>
                <linearGradient id="fallbackLeaf" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={bio.highlightColor} />
                  <stop offset="45%" stopColor={bio.chlorophyllColor} />
                  <stop offset="100%" stopColor={bio.shadowColor} />
                </linearGradient>
                {bio.sootDustOpacity > 0 && (
                  <radialGradient id="fallbackSoot" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#292524" stopOpacity={bio.sootDustOpacity * 0.4} />
                    <stop offset="100%" stopColor="#57534e" stopOpacity={bio.sootDustOpacity * 0.15} />
                  </radialGradient>
                )}
              </defs>

              {/* Main Trunk and Lateral Petioles */}
              <path d="M 150 280 L 150 130" stroke={bio.shadowColor} strokeWidth="8" strokeLinecap="round" fill="none" />
              <path d="M 150 215 Q 120 205 95 190" stroke={bio.shadowColor} strokeWidth="5.5" strokeLinecap="round" fill="none" />
              <path d="M 150 195 Q 180 185 205 170" stroke={bio.shadowColor} strokeWidth="5.5" strokeLinecap="round" fill="none" />

              {/* Left Leaf */}
              <g transform={`rotate(${bio.leafAngleDeg} 95 190)`}>
                <path d="M 95 190 C 55 185, 30 145, 50 110 C 70 80, 110 100, 120 150 C 125 175, 105 190, 95 190 Z" fill="url(#fallbackLeaf)" />
                <path d="M 95 190 Q 75 145 50 110" stroke={bio.highlightColor} strokeWidth="2.5" fill="none" opacity="0.8" />
                {bio.sootDustOpacity > 0 && (
                  <path d="M 95 190 C 55 185, 30 145, 50 110 C 70 80, 110 100, 120 150 Z" fill="url(#fallbackSoot)" />
                )}
              </g>

              {/* Right Leaf */}
              <g transform={`rotate(${-bio.leafAngleDeg} 205 170)`}>
                <path d="M 205 170 C 245 165, 270 125, 250 90 C 230 60, 190 80, 180 130 C 175 155, 195 170, 205 170 Z" fill="url(#fallbackLeaf)" />
                <path d="M 205 170 Q 225 125 250 90" stroke={bio.highlightColor} strokeWidth="2.5" fill="none" opacity="0.8" />
                {bio.sootDustOpacity > 0 && (
                  <path d="M 205 170 C 245 165, 270 125, 250 90 C 230 60, 190 80, 180 130 Z" fill="url(#fallbackSoot)" />
                )}
              </g>

              {/* Top Center Leaf */}
              <g transform={`translate(150, 130) scale(${Math.max(0.65, 1 - Math.abs(bio.leafAngleDeg) * 0.005)}) translate(-150, -130)`}>
                <path d="M 150 130 C 120 90, 120 40, 150 15 C 180 40, 180 90, 150 130 Z" fill="url(#fallbackLeaf)" />
                <path d="M 150 130 V 20" stroke={bio.highlightColor} strokeWidth="2.5" fill="none" opacity="0.8" />
                {bio.sootDustOpacity > 0 && (
                  <path d="M 150 130 C 120 90, 120 40, 150 15 C 180 40, 180 90, 150 130 Z" fill="url(#fallbackSoot)" />
                )}
              </g>

              {/* Ceramic Pot and Soil */}
              <ellipse cx="150" cy="275" rx="58" ry="12" fill="#3f2716" />
              <path d="M 95 275 L 108 342 Q 150 352 192 342 L 205 275 Z" fill="url(#fallbackPot)" />
              <ellipse cx="150" cy="275" rx="60" ry="14" fill="#cbd5e1" />
            </svg>
          </div>
        )}
      </div>

      {/* Atmospheric Weather Simulation Filter Pills */}
      <div className="mb-2">
        <PlantWeatherControls
          activeWeather={weatherOverride}
          onSelectWeather={setWeatherOverride}
        />
      </div>

      {/* Voice & Status Interface */}
      <div className="w-full max-w-md flex flex-col items-center mt-1">
        {plantReplyText ? (
          <div className="w-full backdrop-blur-xl bg-white/80 dark:bg-zinc-900/80 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl p-3.5 mb-2.5 shadow-xs flex items-start gap-2.5 text-left">
            <Volume2 className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
            <div className="text-xs">
              <span className="font-semibold text-blue-600 dark:text-blue-400 block mb-0.5">
                Aero
              </span>
              <p className="text-slate-700 dark:text-zinc-200 leading-relaxed">{plantReplyText}</p>
            </div>
          </div>
        ) : isListening ? (
          <div className="w-full backdrop-blur-xl bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/20 rounded-2xl p-3 mb-2.5 text-xs text-emerald-800 dark:text-emerald-300 flex items-center justify-center gap-2">
            <Sparkles className="w-3.5 h-3.5 animate-spin" />
            <span className="font-medium animate-pulse">
              {transcriptText || 'Listening to ambient room audio...'}
            </span>
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-zinc-400 mb-2.5 text-center leading-relaxed max-w-sm">
            {bio.clinicalDescription}
          </p>
        )}

        {/* Native Siri / Apple Voice Controller Pill */}
        <button
          type="button"
          onClick={onToggleMic}
          className={`flex items-center gap-2 px-5 py-2 rounded-full text-xs font-semibold tracking-tight transition-all backdrop-blur-xl cursor-pointer ${
            isListening
              ? 'bg-rose-500 text-white shadow-[0_4px_16px_rgba(244,63,94,0.35)]'
              : 'bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] border border-black/[0.06] dark:border-white/[0.1] text-slate-800 dark:text-zinc-200'
          }`}
        >
          {isListening ? (
            <>
              <MicOff className="w-3.5 h-3.5" />
              <span>Stop Listening</span>
            </>
          ) : (
            <>
              <Mic className="w-3.5 h-3.5 text-blue-500" />
              <span>Tap to Talk with Aero</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
