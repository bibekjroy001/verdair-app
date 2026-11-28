import React, { useRef, useState, useCallback } from 'react';
import { Mic, MicOff, Volume2, Sparkles, Hand } from 'lucide-react';
import type { AirQualityMetrics } from '../services/openMeteoService';
import type { InversionAnalysis } from '../utils/inversionEngine';
import {
  computePlantBioStatus,
  type PlantBioStatus,
  type WeatherEffectMode,
} from '../utils/plantPhysics';
import { usePlantScene, checkWebGLSupport } from './plant/usePlantScene';

export { computePlantBioStatus, type PlantBioStatus };

const WEATHER_MODES: { id: WeatherEffectMode; label: string; icon: string }[] = [
  { id: 'clear', label: 'Sun', icon: '☀️' },
  { id: 'rain', label: 'Rain', icon: '🌧️' },
  { id: 'snow', label: 'Snow', icon: '❄️' },
  { id: 'smog', label: 'Smog', icon: '🌫️' },
];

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

  const [manualWeather, setManualWeather] = useState<WeatherEffectMode | null>(null);
  const activeWeather = manualWeather ?? bio.weatherMode;

  const [hasWebGlError, setHasWebGlError] = useState(() => !checkWebGLSupport());
  const [isWaving, setIsWaving] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const triggerWave = useCallback(() => {
    setIsWaving(true);
    setTimeout(() => setIsWaving(false), 1600);
  }, []);

  // Hook 3D WebGL scene to canvas
  usePlantScene({
    canvasRef,
    bio,
    weatherOverride: manualWeather ?? undefined,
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
            activeWeather === 'snow'
              ? 'radial-gradient(circle, #38bdf8 0%, transparent 70%)'
              : activeWeather === 'rain'
              ? 'radial-gradient(circle, #60a5fa 0%, transparent 70%)'
              : activeWeather === 'smog'
              ? 'radial-gradient(circle, #f59e0b 0%, transparent 70%)'
              : bio.stage === 'thriving'
              ? 'radial-gradient(circle, #22c55e 0%, transparent 70%)'
              : bio.stage === 'mild_stress'
              ? 'radial-gradient(circle, #84cc16 0%, transparent 70%)'
              : 'radial-gradient(circle, #f97316 0%, transparent 70%)',
        }}
      />

      {/* Floating Status & Weather Capsule */}
      <div className="flex flex-wrap items-center justify-center gap-2 mb-2">
        <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full backdrop-blur-xl bg-white/90 dark:bg-zinc-900/90 border border-black/[0.06] dark:border-white/[0.08] shadow-[0_2px_12px_rgba(0,0,0,0.04)]">
          <span
            className={`w-2.5 h-2.5 rounded-full transition-colors duration-500 ${
              bio.stage === 'thriving'
                ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]'
                : bio.stage === 'mild_stress'
                ? 'bg-lime-500'
                : bio.stage === 'stomata_clogged'
                ? 'bg-amber-500'
                : 'bg-orange-500 shadow-[0_0_8px_rgba(249,115,22,0.5)]'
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

        {/* Apple-Clean Weather Switcher */}
        <div className="flex items-center gap-1 p-0.5 rounded-full backdrop-blur-xl bg-white/80 dark:bg-zinc-900/80 border border-black/[0.05] dark:border-white/[0.07] shadow-2xs">
          {WEATHER_MODES.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => setManualWeather(manualWeather === w.id ? null : w.id)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition-all cursor-pointer ${
                activeWeather === w.id
                  ? 'bg-slate-900 text-white dark:bg-zinc-100 dark:text-zinc-900 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
              title={`Switch weather to ${w.label} (Click again to return to live weather)`}
            >
              <span>{w.icon}</span>
              <span className="hidden sm:inline">{w.label}</span>
            </button>
          ))}
          {manualWeather && (
            <button
              type="button"
              onClick={() => setManualWeather(null)}
              className="text-[10px] text-blue-600 dark:text-blue-400 font-medium px-2 py-0.5 hover:underline"
              title="Reset to live atmospheric weather"
            >
              Live
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={triggerWave}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full backdrop-blur-xl bg-white/80 dark:bg-zinc-900/80 hover:bg-white dark:hover:bg-zinc-800 border border-black/[0.05] dark:border-white/[0.07] text-[11px] text-slate-600 dark:text-zinc-300 transition-all cursor-pointer shadow-2xs active:scale-95"
          title="Tap to wave with Aero"
        >
          <Hand className="w-3 h-3 text-emerald-600 dark:text-emerald-400 animate-pulse" />
          <span>Wave</span>
        </button>
      </div>

      {/* Hero Botanical Stage */}
      <div
        role="button"
        tabIndex={0}
        onClick={triggerWave}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            triggerWave();
          }
        }}
        className={`relative w-full h-80 sm:h-96 md:h-[420px] flex items-center justify-center cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/80 rounded-3xl transition-transform duration-300 select-none ${
          isWaving ? 'animate-bounce' : ''
        }`}
        aria-label={`Aero the living houseplant. Status: ${bio.label}. Click to wave.`}
      >
        {/* Sound Wave Rings during active voice */}
        {(isListening || isSpeaking) && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span
              className={`absolute w-72 h-72 sm:w-84 sm:h-84 rounded-full opacity-20 animate-ping ${
                isSpeaking ? 'bg-blue-400' : 'bg-emerald-400'
              }`}
            />
            <span
              className={`absolute w-56 h-56 sm:w-68 sm:h-68 rounded-full opacity-30 animate-pulse ${
                isSpeaking ? 'bg-blue-500' : 'bg-emerald-500'
              }`}
            />
          </div>
        )}

        {/* 3D WebGL Canvas or High-Fidelity Botanical Botanical Art */}
        {!hasWebGlError ? (
          <canvas
            ref={canvasRef}
            className="w-full h-full block touch-none"
            title="Click or drag to interact with Aero"
          />
        ) : (
          <div className="flex items-center justify-center w-full h-full">
            <svg
              viewBox="0 0 340 400"
              className={`w-72 h-84 sm:w-80 sm:h-96 select-none drop-shadow-2xl transition-transform duration-700 ${
                isWaving ? 'scale-105 rotate-1' : ''
              }`}
            >
              <defs>
                {/* Ceramic Pot & Saucer Gradients */}
                <linearGradient id="ceramicPot" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="40%" stopColor="#f7f5f0" />
                  <stop offset="85%" stopColor="#e9e5dc" />
                  <stop offset="100%" stopColor="#dcd7ce" />
                </linearGradient>
                <linearGradient id="ceramicSaucer" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#e5e0d6" />
                  <stop offset="50%" stopColor="#fdfcf9" />
                  <stop offset="100%" stopColor="#ded9cf" />
                </linearGradient>
                <radialGradient id="potSoil" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#1a120b" />
                  <stop offset="80%" stopColor="#2c1d13" />
                  <stop offset="100%" stopColor="#140d07" />
                </radialGradient>

                {/* Lush Forefront Leaf Gradient */}
                <linearGradient id="forefrontLeaf" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#4ade80" />
                  <stop offset="25%" stopColor={bio.chlorophyllColor} />
                  <stop offset="85%" stopColor="#166534" />
                  <stop offset="100%" stopColor="#14532d" />
                </linearGradient>

                {/* Shaded Background Leaf Gradient */}
                <linearGradient id="backLeaf" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#22c55e" />
                  <stop offset="50%" stopColor="#15803d" />
                  <stop offset="100%" stopColor="#0f3d1b" />
                </linearGradient>

                {/* Specular Cuticle Highlight */}
                <linearGradient id="cuticleSheen" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.4" />
                  <stop offset="50%" stopColor="#ffffff" stopOpacity="0.0" />
                  <stop offset="100%" stopColor="#000000" stopOpacity="0.15" />
                </linearGradient>

                {/* Weather Effects Gradients */}
                <radialGradient id="dewDrop" cx="30%" cy="30%" r="70%">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
                  <stop offset="60%" stopColor="#bae6fd" stopOpacity="0.7" />
                  <stop offset="100%" stopColor="#0284c7" stopOpacity="0.35" />
                </radialGradient>
                <linearGradient id="frostRim" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.9" />
                  <stop offset="50%" stopColor="#ffffff" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#bae6fd" stopOpacity="0.85" />
                </linearGradient>
                <radialGradient id="sunHalo" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#fef08a" stopOpacity="0.25" />
                  <stop offset="70%" stopColor="#fef9c3" stopOpacity="0.08" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                </radialGradient>

                {/* Stem Gradient */}
                <linearGradient id="stemGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#14532d" />
                  <stop offset="50%" stopColor="#22c55e" />
                  <stop offset="100%" stopColor="#0f3d1b" />
                </linearGradient>
              </defs>

              {/* Plant Shadow on Surface */}
              <ellipse cx="170" cy="382" rx="75" ry="12" fill="rgba(0,0,0,0.08)" />

              {/* Ceramic Drainage Saucer Base */}
              <ellipse cx="170" cy="365" rx="66" ry="14" fill="url(#ceramicSaucer)" />
              <path d="M 104 365 L 108 376 Q 170 384 232 376 L 236 365 Z" fill="url(#ceramicSaucer)" />

              {/* Main Pot Body (Rounded Ceramic Planter) */}
              <path
                d="M 112 360 C 104 310, 100 280, 104 250 C 106 230, 108 220, 114 210 Q 170 206 226 210 C 232 220, 234 230, 236 250 C 240 280, 236 310, 228 360 Q 170 372 112 360 Z"
                fill="url(#ceramicPot)"
              />
              {/* Outer Rim Collar */}
              <ellipse cx="170" cy="210" rx="60" ry="14" fill="url(#ceramicPot)" />
              {/* Moist Potting Soil */}
              <ellipse cx="170" cy="210" rx="54" ry="11" fill="url(#potSoil)" />

              {/* Frost Crystal Trim on Saucer & Rim (Snow Mode) */}
              {activeWeather === 'snow' && (
                <>
                  <ellipse cx="170" cy="365" rx="66" ry="14" fill="none" stroke="url(#frostRim)" strokeWidth="2.5" />
                  <ellipse cx="170" cy="210" rx="60" ry="14" fill="none" stroke="url(#frostRim)" strokeWidth="3" />
                </>
              )}

              {/* FOLIAGE GROUP (7 Layered Botanical Broad Leaves) */}
              <g className={`transition-transform duration-500 origin-[170px_210px] ${isWaving ? 'animate-pulse' : ''}`}>
                {/* 1. Deep Background Left Leaf */}
                <g transform={`rotate(${bio.leafAngleDeg - 12} 115 150)`}>
                  <path d="M 166 210 Q 135 180 115 150" stroke="#166534" strokeWidth="6" strokeLinecap="round" fill="none" />
                  <path d="M 115 150 C 75 145, 45 105, 70 70 C 95 40, 140 65, 150 115 C 155 135, 130 150, 115 150 Z" fill="url(#backLeaf)" opacity="0.9" />
                  <path d="M 115 150 Q 95 105 70 70" stroke="#86efac" strokeWidth="2.5" fill="none" opacity="0.6" />
                </g>

                {/* 2. Deep Background Right Leaf */}
                <g transform={`rotate(${-bio.leafAngleDeg + 14} 225 150)`}>
                  <path d="M 174 210 Q 205 180 225 150" stroke="#166534" strokeWidth="6" strokeLinecap="round" fill="none" />
                  <path d="M 225 150 C 265 145, 295 105, 270 70 C 245 40, 200 65, 190 115 C 185 135, 210 150, 225 150 Z" fill="url(#backLeaf)" opacity="0.9" />
                  <path d="M 225 150 Q 245 105 270 70" stroke="#86efac" strokeWidth="2.5" fill="none" opacity="0.6" />
                </g>

                {/* Central Woody Stem */}
                <path d="M 170 215 L 170 120" stroke="url(#stemGrad)" strokeWidth="9" strokeLinecap="round" fill="none" />

                {/* 3. Mid-Tier Left Arching Leaf (Broad Ficus Leaf) */}
                <g transform={`rotate(${bio.leafAngleDeg} 100 175)`}>
                  <path d="M 170 190 Q 130 185 100 175" stroke="#15803d" strokeWidth="6" strokeLinecap="round" fill="none" />
                  <path
                    d="M 100 175 C 50 170, 20 125, 45 85 C 70 50, 120 75, 130 135 C 135 160, 112 175, 100 175 Z"
                    fill="url(#forefrontLeaf)"
                  />
                  {/* Primary Midrib Vein */}
                  <path d="M 100 175 Q 75 125 45 85" stroke="#bbf7d0" strokeWidth="3" fill="none" opacity="0.85" />
                  {/* Lateral Secondary Veins */}
                  <path d="M 90 162 Q 72 150 56 142" stroke="#bbf7d0" strokeWidth="1.8" fill="none" opacity="0.6" />
                  <path d="M 78 142 Q 62 128 48 116" stroke="#bbf7d0" strokeWidth="1.8" fill="none" opacity="0.6" />
                  <path d="M 66 120 Q 55 106 48 94" stroke="#bbf7d0" strokeWidth="1.8" fill="none" opacity="0.6" />
                  {/* Specular Cuticle Highlight Sheen */}
                  <path
                    d="M 100 175 C 50 170, 20 125, 45 85 C 70 50, 120 75, 130 135 Z"
                    fill="url(#cuticleSheen)"
                  />
                </g>

                {/* 4. Mid-Tier Right Arching Leaf */}
                <g transform={`rotate(${-bio.leafAngleDeg} 240 175)`}>
                  <path d="M 170 190 Q 210 185 240 175" stroke="#15803d" strokeWidth="6" strokeLinecap="round" fill="none" />
                  <path
                    d="M 240 175 C 290 170, 320 125, 295 85 C 270 50, 220 75, 210 135 C 205 160, 228 175, 240 175 Z"
                    fill="url(#forefrontLeaf)"
                  />
                  {/* Primary Midrib Vein */}
                  <path d="M 240 175 Q 265 125 295 85" stroke="#bbf7d0" strokeWidth="3" fill="none" opacity="0.85" />
                  {/* Lateral Secondary Veins */}
                  <path d="M 250 162 Q 268 150 284 142" stroke="#bbf7d0" strokeWidth="1.8" fill="none" opacity="0.6" />
                  <path d="M 262 142 Q 278 128 292 116" stroke="#bbf7d0" strokeWidth="1.8" fill="none" opacity="0.6" />
                  <path d="M 274 120 Q 285 106 292 94" stroke="#bbf7d0" strokeWidth="1.8" fill="none" opacity="0.6" />
                  {/* Specular Cuticle Highlight Sheen */}
                  <path
                    d="M 240 175 C 290 170, 320 125, 295 85 C 270 50, 220 75, 210 135 Z"
                    fill="url(#cuticleSheen)"
                  />
                </g>

                {/* 5. Center-Left Forefront Spreading Leaf */}
                <g transform={`rotate(${bio.leafAngleDeg * 0.7} 130 145)`}>
                  <path d="M 170 160 Q 150 152 130 145" stroke="#15803d" strokeWidth="5.5" strokeLinecap="round" fill="none" />
                  <path
                    d="M 130 145 C 90 130, 70 85, 95 48 C 120 20, 160 45, 165 98 C 168 122, 145 142, 130 145 Z"
                    fill="url(#forefrontLeaf)"
                  />
                  <path d="M 130 145 Q 110 92 95 48" stroke="#bbf7d0" strokeWidth="2.8" fill="none" opacity="0.9" />
                  <path d="M 124 128 Q 106 116 94 108" stroke="#bbf7d0" strokeWidth="1.6" fill="none" opacity="0.6" />
                  <path d="M 115 108 Q 102 96 92 84" stroke="#bbf7d0" strokeWidth="1.6" fill="none" opacity="0.6" />
                </g>

                {/* 6. Center-Right Forefront Spreading Leaf */}
                <g transform={`rotate(${-bio.leafAngleDeg * 0.7} 210 145)`}>
                  <path d="M 170 160 Q 190 152 210 145" stroke="#15803d" strokeWidth="5.5" strokeLinecap="round" fill="none" />
                  <path
                    d="M 210 145 C 250 130, 270 85, 245 48 C 220 20, 180 45, 175 98 C 172 122, 195 142, 210 145 Z"
                    fill="url(#forefrontLeaf)"
                  />
                  <path d="M 210 145 Q 230 92 245 48" stroke="#bbf7d0" strokeWidth="2.8" fill="none" opacity="0.9" />
                  <path d="M 216 128 Q 234 116 246 108" stroke="#bbf7d0" strokeWidth="1.6" fill="none" opacity="0.6" />
                  <path d="M 225 108 Q 238 96 248 84" stroke="#bbf7d0" strokeWidth="1.6" fill="none" opacity="0.6" />
                </g>

                {/* 7. Crowning Tender Apex Top Leaf (Upright Shoot) */}
                <g transform={`translate(170, 120) scale(${Math.max(0.72, 1 - Math.abs(bio.leafAngleDeg) * 0.005)}) translate(-170, -120)`}>
                  <path
                    d="M 170 120 C 140 80, 138 25, 170 4 C 202 25, 200 80, 170 120 Z"
                    fill="url(#forefrontLeaf)"
                  />
                  <path d="M 170 120 V 10" stroke="#dcfce7" strokeWidth="3" fill="none" opacity="0.95" />
                  <path d="M 170 95 Q 156 84 148 76" stroke="#bbf7d0" strokeWidth="1.8" fill="none" opacity="0.6" />
                  <path d="M 170 95 Q 184 84 192 76" stroke="#bbf7d0" strokeWidth="1.8" fill="none" opacity="0.6" />
                  <path d="M 170 70 Q 158 58 152 50" stroke="#bbf7d0" strokeWidth="1.8" fill="none" opacity="0.6" />
                  <path d="M 170 70 Q 182 58 188 50" stroke="#bbf7d0" strokeWidth="1.8" fill="none" opacity="0.6" />
                </g>

                {/* Rain Dewdrops on Cuticles */}
                {activeWeather === 'rain' && (
                  <g className="pointer-events-none transition-opacity duration-500">
                    <ellipse cx="80" cy="120" rx="4.5" ry="3.2" fill="url(#dewDrop)" />
                    <circle cx="78.5" cy="118.5" r="1.2" fill="#ffffff" />
                    <ellipse cx="115" cy="160" rx="3.8" ry="2.8" fill="url(#dewDrop)" />
                    <circle cx="113.8" cy="158.8" r="1.0" fill="#ffffff" />
                    <ellipse cx="260" cy="120" rx="4.5" ry="3.2" fill="url(#dewDrop)" />
                    <circle cx="258.5" cy="118.5" r="1.2" fill="#ffffff" />
                    <ellipse cx="225" cy="160" rx="3.8" ry="2.8" fill="url(#dewDrop)" />
                    <circle cx="223.8" cy="158.8" r="1.0" fill="#ffffff" />
                    <ellipse cx="170" cy="50" rx="4.0" ry="3.0" fill="url(#dewDrop)" />
                    <circle cx="168.8" cy="48.8" r="1.1" fill="#ffffff" />
                  </g>
                )}
              </g>

              {/* Sun Ray Halo (Clear Mode) */}
              {activeWeather === 'clear' && (
                <circle cx="170" cy="140" r="135" fill="url(#sunHalo)" pointerEvents="none" />
              )}

              {/* Soft Falling Snowflakes (Snow Mode) */}
              {activeWeather === 'snow' && (
                <g className="pointer-events-none transition-opacity duration-500">
                  <circle cx="85" cy="90" r="2.2" fill="#ffffff" opacity="0.85" />
                  <circle cx="130" cy="45" r="3.0" fill="#ffffff" opacity="0.9" />
                  <circle cx="210" cy="65" r="2.5" fill="#ffffff" opacity="0.85" />
                  <circle cx="260" cy="110" r="3.2" fill="#ffffff" opacity="0.9" />
                  <circle cx="100" cy="190" r="2.0" fill="#ffffff" opacity="0.75" />
                  <circle cx="240" cy="205" r="2.2" fill="#ffffff" opacity="0.8" />
                  <circle cx="165" cy="160" r="1.8" fill="#ffffff" opacity="0.85" />
                </g>
              )}
            </svg>
          </div>
        )}
      </div>

      {/* Voice & Status Interface */}
      <div className="w-full max-w-md flex flex-col items-center mt-2">
        {plantReplyText ? (
          <div className="w-full backdrop-blur-xl bg-white/95 dark:bg-zinc-900/95 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl p-4 mb-3 shadow-sm flex items-start gap-3 text-left">
            <Volume2 className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
            <div className="text-sm">
              <span className="font-semibold text-blue-600 dark:text-blue-400 block mb-0.5">
                Aero
              </span>
              <p className="text-slate-800 dark:text-zinc-100 leading-relaxed font-medium">{plantReplyText}</p>
            </div>
          </div>
        ) : isListening ? (
          <div className="w-full backdrop-blur-xl bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/20 rounded-2xl p-3.5 mb-3 text-sm text-emerald-800 dark:text-emerald-300 flex items-center justify-center gap-2.5">
            <Sparkles className="w-4 h-4 animate-spin text-emerald-600" />
            <span className="font-medium animate-pulse">
              {transcriptText || 'Listening... Ask your question'}
            </span>
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-zinc-400 mb-3 text-center leading-relaxed max-w-sm">
            {bio.clinicalDescription}
          </p>
        )}

        {/* Big Accessible Grandmother-Friendly Talk Button */}
        <button
          type="button"
          onClick={onToggleMic}
          className={`flex items-center justify-center gap-2.5 px-6 py-3 rounded-full text-sm font-semibold tracking-tight transition-all backdrop-blur-xl cursor-pointer shadow-sm ${
            isListening
              ? 'bg-rose-500 text-white shadow-[0_4px_16px_rgba(244,63,94,0.35)]'
              : 'bg-blue-600 hover:bg-blue-700 text-white shadow-[0_4px_14px_rgba(37,99,235,0.25)]'
          }`}
        >
          {isListening ? (
            <>
              <MicOff className="w-4 h-4" />
              <span>Stop Listening</span>
            </>
          ) : (
            <>
              <Mic className="w-4 h-4" />
              <span>Tap to Talk with Aero</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
