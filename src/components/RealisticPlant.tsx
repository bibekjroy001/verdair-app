import React from 'react';
import { Mic, MicOff, Volume2, Sparkles } from 'lucide-react';
import type { AirQualityMetrics } from '../services/openMeteoService';
import type { InversionAnalysis } from '../utils/inversionEngine';

export interface PlantBioStatus {
  stage: 'thriving' | 'mild_stress' | 'stomata_clogged' | 'severe_smog' | 'hazardous';
  label: string;
  leafAngleDeg: number;
  chlorophyllColor: string;
  highlightColor: string;
  shadowColor: string;
  marginBrowning: boolean;
  sootDustOpacity: number;
  swayDurationSec: number;
  turgorScore: number; // 0 to 100
  clinicalDescription: string;
}

export function computePlantBioStatus(
  aqi: number,
  pm25: number,
  _temperature: number,
  isMorningTrap: boolean
): PlantBioStatus {
  // Biological leaf stress physics modeled on Ficus / Spathiphyllum indoor bio-sentinels
  if (aqi <= 50 && pm25 <= 30) {
    return {
      stage: 'thriving',
      label: 'Thriving & Transpiring',
      leafAngleDeg: 0,
      chlorophyllColor: '#22c55e',
      highlightColor: '#86efac',
      shadowColor: '#15803d',
      marginBrowning: false,
      sootDustOpacity: 0,
      swayDurationSec: 4.5,
      turgorScore: 98,
      clinicalDescription: 'Stomata wide open; active transpiration and indoor oxygenation.',
    };
  }

  if (aqi <= 100 || pm25 <= 60) {
    return {
      stage: 'mild_stress',
      label: 'Mild Stomatal Defense',
      leafAngleDeg: -8,
      chlorophyllColor: '#65a30d',
      highlightColor: '#bef264',
      shadowColor: '#3f6212',
      marginBrowning: false,
      sootDustOpacity: 0.1,
      swayDurationSec: 5.5,
      turgorScore: 82,
      clinicalDescription: 'Slight stomatal constriction to conserve internal moisture against fine dust.',
    };
  }

  if (aqi <= 200 || pm25 <= 120) {
    return {
      stage: 'stomata_clogged',
      label: 'Stomata Clogged & Yellowing',
      leafAngleDeg: -22,
      chlorophyllColor: '#ca8a04',
      highlightColor: '#fde047',
      shadowColor: '#854d0e',
      marginBrowning: true,
      sootDustOpacity: 0.35,
      swayDurationSec: 7,
      turgorScore: 58,
      clinicalDescription: 'Particulate matter accumulating on cuticle; chlorophyll synthesis inhibited.',
    };
  }

  if (aqi <= 300 || isMorningTrap) {
    return {
      stage: 'severe_smog',
      label: 'Smog Inversion Wilting',
      leafAngleDeg: -38,
      chlorophyllColor: '#854d0e',
      highlightColor: '#ca8a04',
      shadowColor: '#451a03',
      marginBrowning: true,
      sootDustOpacity: 0.65,
      swayDurationSec: 9,
      turgorScore: 34,
      clinicalDescription: 'Severe turgor loss; nocturnal temperature inversion trapping toxic ground aerosols.',
    };
  }

  return {
    stage: 'hazardous',
    label: 'Critical Desiccation & Choked',
    leafAngleDeg: -52,
    chlorophyllColor: '#523419',
    highlightColor: '#854d0e',
    shadowColor: '#271103',
    marginBrowning: true,
    sootDustOpacity: 0.88,
    swayDurationSec: 12,
    turgorScore: 12,
    clinicalDescription: 'Emergency cellular stress; acute particulate choking. Immediate filtration required.',
  };
}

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

  const bio = computePlantBioStatus(aqi, pm25, metrics.temperature, isTrapHour);

  // Dynamic leaf drop transformations based on bio turgor loss
  const leftLeafTransform = `rotate(${bio.leafAngleDeg} 110 200)`;
  const rightLeafTransform = `rotate(${-bio.leafAngleDeg} 190 200)`;
  const topLeafTransform = `rotate(${bio.leafAngleDeg * 0.4} 150 140) scale(${1 - Math.abs(bio.leafAngleDeg) * 0.005})`;

  return (
    <div className="flex flex-col items-center w-full max-w-xl mx-auto">
      {/* Interactive Plant Stage Card */}
      <div
        className={`relative w-full rounded-3xl p-6 sm:p-8 transition-all duration-500 border ${
          isSpeaking
            ? 'bg-blue-50/80 border-blue-300 shadow-lg ring-4 ring-blue-500/10 dark:bg-blue-950/20 dark:border-blue-700'
            : isListening
            ? 'bg-emerald-50/80 border-emerald-300 shadow-lg ring-4 ring-emerald-500/10 dark:bg-emerald-950/20 dark:border-emerald-700'
            : 'bg-white border-slate-200/80 shadow-sm dark:bg-zinc-900 dark:border-zinc-800'
        }`}
      >
        {/* Floating Plant Status Ribbon */}
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <span
              className={`w-2.5 h-2.5 rounded-full animate-pulse ${
                bio.stage === 'thriving'
                  ? 'bg-emerald-500'
                  : bio.stage === 'mild_stress'
                  ? 'bg-lime-500'
                  : bio.stage === 'stomata_clogged'
                  ? 'bg-amber-500'
                  : 'bg-rose-500'
              }`}
            />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-300">
              Aero · Bio-Sentinel
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300">
              Turgor: {bio.turgorScore}%
            </span>
            <span
              className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                bio.stage === 'thriving'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                  : bio.stage === 'mild_stress'
                  ? 'bg-lime-100 text-lime-800 dark:bg-lime-950 dark:text-lime-300'
                  : bio.stage === 'stomata_clogged'
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                  : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
              }`}
            >
              {bio.label}
            </span>
          </div>
        </div>

        {/* Realistic SVG Botanical Model */}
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
          className="relative mx-auto flex items-center justify-center cursor-pointer group focus:outline-hidden focus-visible:ring-2 focus-visible:ring-blue-500 rounded-2xl py-2"
          aria-label={`Aero the living plant bio-sentinel. Current biological status: ${bio.label}. Click to talk in real-time.`}
          title="Click to talk with Aero via microphone"
        >
          {/* Acoustic Speech Wave Rings when listening or speaking */}
          {(isListening || isSpeaking) && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <span
                className={`absolute w-64 h-64 sm:w-80 sm:h-80 rounded-full opacity-20 animate-ping ${
                  isSpeaking ? 'bg-blue-500' : 'bg-emerald-500'
                }`}
              />
              <span
                className={`absolute w-52 h-52 sm:w-64 sm:h-64 rounded-full opacity-30 animate-pulse ${
                  isSpeaking ? 'bg-blue-400' : 'bg-emerald-400'
                }`}
              />
            </div>
          )}

          <svg
            viewBox="0 0 300 360"
            className={`w-64 h-72 sm:w-76 sm:h-84 transition-transform duration-700 ease-out select-none ${
              isSpeaking ? 'scale-105' : 'group-hover:scale-102'
            }`}
            style={{
              filter:
                bio.sootDustOpacity > 0.4
                  ? `drop-shadow(0 12px 24px rgba(40, 25, 10, 0.25))`
                  : `drop-shadow(0 12px 24px rgba(16, 185, 129, 0.15))`,
            }}
          >
            <defs>
              {/* Ceramic Pot Linear Gradient */}
              <linearGradient id="potGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f8fafc" />
                <stop offset="50%" stopColor="#e2e8f0" />
                <stop offset="100%" stopColor="#cbd5e1" />
              </linearGradient>

              {/* Pot Rim Gradient */}
              <linearGradient id="potRimGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#cbd5e1" />
                <stop offset="50%" stopColor="#f1f5f9" />
                <stop offset="100%" stopColor="#94a3b8" />
              </linearGradient>

              {/* Dynamic Leaf Chlorophyll Gradient */}
              <linearGradient id="leafGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={bio.highlightColor} />
                <stop offset="45%" stopColor={bio.chlorophyllColor} />
                <stop offset="100%" stopColor={bio.shadowColor} />
              </linearGradient>

              {/* Leaf Soot Haze Filter */}
              <radialGradient id="sootHaze" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#1e293b" stopOpacity={bio.sootDustOpacity * 0.9} />
                <stop offset="100%" stopColor="#475569" stopOpacity={bio.sootDustOpacity * 0.3} />
              </radialGradient>
            </defs>

            {/* Stem Architecture */}
            <g className="transition-all duration-700 ease-out">
              {/* Main Trunk */}
              <path
                d="M 150 290 Q 150 200 150 130"
                stroke={bio.shadowColor}
                strokeWidth="10"
                strokeLinecap="round"
                fill="none"
              />
              {/* Left Branch */}
              <path
                d="M 150 230 Q 120 210 90 190"
                stroke={bio.shadowColor}
                strokeWidth="7"
                strokeLinecap="round"
                fill="none"
              />
              {/* Right Branch */}
              <path
                d="M 150 210 Q 180 190 210 170"
                stroke={bio.shadowColor}
                strokeWidth="7"
                strokeLinecap="round"
                fill="none"
              />
            </g>

            {/* Botanical Foliage (Rubber Plant Leaves with Organic Ribs) */}
            {/* Left Lower Leaf */}
            <g transform={leftLeafTransform} className="transition-all duration-700 origin-[110px_200px]">
              <path
                d="M 90 190 C 40 180, 20 130, 45 95 C 70 70, 115 100, 125 150 C 130 175, 105 190, 90 190 Z"
                fill="url(#leafGradient)"
              />
              {/* Leaf Midrib */}
              <path d="M 90 190 Q 75 140 45 95" stroke={bio.highlightColor} strokeWidth="2.5" fill="none" opacity="0.75" />
              {/* Soot Dust Overlay */}
              {bio.sootDustOpacity > 0 && (
                <path
                  d="M 90 190 C 40 180, 20 130, 45 95 C 70 70, 115 100, 125 150 Z"
                  fill="url(#sootHaze)"
                />
              )}
            </g>

            {/* Right Middle Leaf */}
            <g transform={rightLeafTransform} className="transition-all duration-700 origin-[190px_200px]">
              <path
                d="M 210 170 C 260 160, 280 110, 255 75 C 230 50, 185 80, 175 130 C 170 155, 195 170, 210 170 Z"
                fill="url(#leafGradient)"
              />
              {/* Leaf Midrib */}
              <path d="M 210 170 Q 225 120 255 75" stroke={bio.highlightColor} strokeWidth="2.5" fill="none" opacity="0.75" />
              {/* Soot Dust Overlay */}
              {bio.sootDustOpacity > 0 && (
                <path
                  d="M 210 170 C 260 160, 280 110, 255 75 C 230 50, 185 80, 175 130 Z"
                  fill="url(#sootHaze)"
                />
              )}
            </g>

            {/* Top Center Turgid Leaf */}
            <g transform={topLeafTransform} className="transition-all duration-700 origin-[150px_140px]">
              <path
                d="M 150 130 C 120 90, 120 40, 150 15 C 180 40, 180 90, 150 130 Z"
                fill="url(#leafGradient)"
              />
              {/* Leaf Midrib */}
              <path d="M 150 130 V 20" stroke={bio.highlightColor} strokeWidth="2.5" fill="none" opacity="0.8" />
              {/* Soot Dust Overlay */}
              {bio.sootDustOpacity > 0 && (
                <path d="M 150 130 C 120 90, 120 40, 150 15 C 180 40, 180 90, 150 130 Z" fill="url(#sootHaze)" />
              )}
            </g>

            {/* Minimalist Ceramic Planter Pot */}
            <g>
              {/* Pot Soil Bed */}
              <ellipse cx="150" cy="275" rx="60" ry="12" fill="#3f2716" />
              {/* Pot Body */}
              <path d="M 90 275 L 105 345 Q 150 355 195 345 L 210 275 Z" fill="url(#potGradient)" />
              {/* Pot Top Rim */}
              <ellipse cx="150" cy="275" rx="62" ry="14" fill="url(#potRimGradient)" />
              {/* Pot Base Shadow */}
              <ellipse cx="150" cy="350" rx="48" ry="8" fill="#94a3b8" opacity="0.3" />
            </g>
          </svg>
        </div>

        {/* Direct Voice & Status Interaction Interface */}
        <div className="flex flex-col items-center mt-3 text-center">
          {/* Spoken Response Bubble */}
          {plantReplyText ? (
            <div className="w-full bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700 rounded-2xl p-3.5 mb-3 text-sm text-slate-800 dark:text-zinc-200 shadow-xs flex items-start gap-2.5 text-left animate-fadeIn">
              <Volume2 className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-xs text-blue-600 dark:text-blue-400 uppercase tracking-wider mb-0.5">
                  Aero says:
                </p>
                <p className="leading-relaxed">{plantReplyText}</p>
              </div>
            </div>
          ) : isListening ? (
            <div className="w-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl p-3 mb-3 text-sm text-emerald-800 dark:text-emerald-300 shadow-xs flex items-center justify-center gap-2">
              <Sparkles className="w-4 h-4 animate-spin" />
              <span className="font-medium animate-pulse">
                {transcriptText || 'Listening to your voice... Speak now.'}
              </span>
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-zinc-400 mb-3 max-w-sm">
              {bio.clinicalDescription}
            </p>
          )}

          {/* Voice Action Button */}
          <button
            type="button"
            onClick={onToggleMic}
            className={`flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all shadow-xs ${
              isListening
                ? 'bg-rose-600 hover:bg-rose-700 text-white ring-4 ring-rose-500/20'
                : 'bg-blue-600 hover:bg-blue-700 text-white ring-4 ring-blue-500/10'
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
    </div>
  );
};
