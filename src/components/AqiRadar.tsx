import React from 'react';
import { AlertTriangle, Sun, Lock, CheckCircle2, HeartPulse, Sparkles } from 'lucide-react';
import type { AirQualityMetrics } from '../services/openMeteoService';
import type { InversionAnalysis } from '../utils/inversionEngine';

interface AqiRadarProps {
  metrics: AirQualityMetrics;
  inversion: InversionAnalysis;
  onOpenReportModal: () => void;
  onImproveLocation?: () => void;
}

export const AqiRadar: React.FC<AqiRadarProps> = ({
  metrics,
  inversion,
  onOpenReportModal,
  onImproveLocation,
}) => {
  const { aqiResult, pm25, pm10, temperature, humidity, windSpeed, locationName, country, timestamp } = metrics;
  const { aqi, category, dominantPollutant } = aqiResult;
  const isTrapHour = inversion.currentProfile.isMorningTrap;
  const isSolarHour = inversion.currentProfile.isSolarWindow;
  const isSevereEmergency = aqi >= 301;

  const formattedTime = new Date(timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });

  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const aqiClamped = Math.min(500, Math.max(0, aqi));
  const strokeDashoffset = circumference - (aqiClamped / 500) * circumference;

  return (
    <div className="space-y-4">
      {/* Location Metadata Header */}
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
        <div>
          <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {locationName} Airshed & Telemetry
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            {country} · Updated {formattedTime} ·{' '}
            <button
              type="button"
              onClick={onImproveLocation}
              className="text-blue-600 dark:text-blue-400 hover:underline font-medium focus:outline-none"
            >
              Update location
            </button>
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenReportModal}
          className="self-start sm:self-auto flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium backdrop-blur-xl bg-black/[0.04] dark:bg-white/[0.08] hover:bg-black/[0.07] dark:hover:bg-white/[0.12] border border-black/[0.05] dark:border-white/[0.08] text-slate-800 dark:text-zinc-200 transition-colors"
        >
          <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
          <span>Report Smoke</span>
        </button>
      </div>

      {/* Atmospheric Alert Capsule */}
      <div
        className={`p-4 rounded-2xl border transition-all ${
          isTrapHour || isSevereEmergency
            ? 'bg-rose-500/10 border-rose-500/20 text-rose-950 dark:text-rose-100'
            : isSolarHour
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-950 dark:text-emerald-100'
            : 'bg-amber-500/10 border-amber-500/20 text-amber-950 dark:text-amber-100'
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`p-2 rounded-xl shrink-0 mt-0.5 ${
              isTrapHour || isSevereEmergency
                ? 'bg-rose-500 text-white'
                : isSolarHour
                ? 'bg-emerald-500 text-white'
                : 'bg-amber-500 text-white'
            }`}
          >
            {isTrapHour || isSevereEmergency ? (
              <Lock className="w-4 h-4 stroke-[2.2]" />
            ) : isSolarHour ? (
              <CheckCircle2 className="w-4 h-4 stroke-[2.2]" />
            ) : (
              <AlertTriangle className="w-4 h-4 stroke-[2.2]" />
            )}
          </div>

          <div className="flex-1">
            <div className="flex items-center gap-2 mb-0.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.1]">
                {isTrapHour ? 'Ground Inversion Trap' : isSolarHour ? 'Solar Convective Window' : 'Caution Advised'}
              </span>
            </div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {isTrapHour
                ? 'Keep windows tightly sealed during morning boundary trap'
                : isSolarHour
                ? 'Safe to cross-ventilate home before 3:15 PM'
                : 'Maintain sealed indoor air; run continuous filtration'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-zinc-300 mt-1 leading-relaxed">
              {isTrapHour
                ? `Shallow ${inversion.currentProfile.mixingHeightMeters}m atmospheric inversion layer is trapping particulate smoke near the ground. Opening windows now will degrade indoor air.`
                : isSolarHour
                ? 'Solar heating has temporarily dispersed the boundary smog cap. Ventilate indoor rooms for 30–45 mins to exhaust accumulated CO2.'
                : `Current PM2.5 is elevated (${pm25} µg/m³). Asthmatic and vulnerable individuals should minimize outdoor exposure.`}
            </p>
          </div>
        </div>
      </div>

      {/* Primary Atmospheric Metrics Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Main AQI Card (7 cols) */}
        <div className="lg:col-span-7 backdrop-blur-xl bg-white/80 dark:bg-zinc-900/80 border border-black/[0.06] dark:border-white/[0.08] rounded-3xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.08] text-slate-700 dark:text-zinc-300">
                {category.category} Air Quality
              </span>
              <span className="text-xs font-mono text-slate-500 dark:text-zinc-400">
                Dominant: {dominantPollutant.toUpperCase()}
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-4 my-2">
              <div className="flex items-baseline gap-2">
                <span className="text-6xl sm:text-7xl font-semibold tracking-tighter text-slate-900 dark:text-white font-mono">
                  {aqi}
                </span>
                <span className="text-xs font-semibold text-slate-400 dark:text-zinc-500 font-mono">
                  CPCB AQI
                </span>
              </div>

              <div className="text-right">
                <div className="flex items-center justify-end gap-1.5 text-slate-900 dark:text-white">
                  <Sun className="w-5 h-5 text-amber-500" />
                  <span className="text-2xl font-semibold font-mono">{temperature}°C</span>
                </div>
                <span className="text-xs text-slate-500 dark:text-zinc-400 block mt-0.5">
                  {humidity}% humidity · {windSpeed} km/h wind
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-black/[0.05] dark:border-white/[0.06] flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
            <span>Mixing Layer: <strong className="text-slate-800 dark:text-zinc-200 font-mono">{inversion.currentProfile.mixingHeightMeters}m</strong></span>
            <span>US EPA Equiv: <strong className="text-slate-800 dark:text-zinc-200 font-mono">{aqiResult.usEpaAqi}</strong></span>
          </div>
        </div>

        {/* Circular Gauge & Health Card (5 cols) */}
        <div className="lg:col-span-5 backdrop-blur-xl bg-white/80 dark:bg-zinc-900/80 border border-black/[0.06] dark:border-white/[0.08] rounded-3xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center gap-4">
            <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
              <svg className="w-20 h-20 transform -rotate-90">
                <circle
                  cx="40"
                  cy="40"
                  r={radius}
                  stroke="currentColor"
                  strokeWidth="6"
                  fill="transparent"
                  className="text-black/[0.06] dark:text-white/[0.08]"
                />
                <circle
                  cx="40"
                  cy="40"
                  r={radius}
                  stroke={category.color}
                  strokeWidth="6"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  fill="transparent"
                  className="transition-all duration-1000 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-lg font-bold font-mono text-slate-900 dark:text-white">
                  {aqi}
                </span>
                <span className="text-[9px] font-mono text-slate-400">AQI</span>
              </div>
            </div>

            <div className="flex-1">
              <span className="text-sm font-semibold block text-slate-900 dark:text-white">
                {category.category}
              </span>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 leading-snug">
                {category.healthAdvisory}
              </p>
            </div>
          </div>

          {isSevereEmergency && (
            <div className="mt-4 p-2.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center gap-2 text-xs text-rose-800 dark:text-rose-300">
              <HeartPulse className="w-4 h-4 text-rose-500 shrink-0" />
              <span className="font-medium">Pediatric alert: Keep asthma inhalers warm and immediately accessible.</span>
            </div>
          )}
        </div>
      </div>

      {/* 4 Compact Telemetry Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="backdrop-blur-xl bg-white/80 dark:bg-zinc-900/80 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl p-4 shadow-2xs">
          <span className="text-[11px] text-slate-400 dark:text-zinc-500 uppercase tracking-wider block font-semibold">
            PM2.5 (Fine Dust)
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl font-semibold font-mono text-slate-900 dark:text-white">{pm25}</span>
            <span className="text-xs text-slate-400 font-mono">µg/m³</span>
          </div>
        </div>

        <div className="backdrop-blur-xl bg-white/80 dark:bg-zinc-900/80 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl p-4 shadow-2xs">
          <span className="text-[11px] text-slate-400 dark:text-zinc-500 uppercase tracking-wider block font-semibold">
            PM10 (Coarse Dust)
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl font-semibold font-mono text-slate-900 dark:text-white">{pm10}</span>
            <span className="text-xs text-slate-400 font-mono">µg/m³</span>
          </div>
        </div>

        <div className="backdrop-blur-xl bg-white/80 dark:bg-zinc-900/80 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl p-4 shadow-2xs">
          <span className="text-[11px] text-slate-400 dark:text-zinc-500 uppercase tracking-wider block font-semibold">
            Boundary Layer
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl font-semibold font-mono text-slate-900 dark:text-white">
              {inversion.currentProfile.mixingHeightMeters}
            </span>
            <span className="text-xs text-slate-400 font-mono">meters</span>
          </div>
        </div>

        <div className="backdrop-blur-xl bg-white/80 dark:bg-zinc-900/80 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl p-4 shadow-2xs">
          <span className="text-[11px] text-slate-400 dark:text-zinc-500 uppercase tracking-wider block font-semibold">
            Wind Velocity
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl font-semibold font-mono text-slate-900 dark:text-white">{windSpeed}</span>
            <span className="text-xs text-slate-400 font-mono">km/h</span>
          </div>
        </div>
      </div>

      {/* 3 Zero-Cost Immediate Actions */}
      <div className="backdrop-blur-xl bg-white/80 dark:bg-zinc-900/80 border border-black/[0.06] dark:border-white/[0.08] rounded-3xl p-5 sm:p-6 shadow-sm">
        <h3 className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5 uppercase tracking-wider mb-3">
          <Sparkles className="w-3.5 h-3.5 text-blue-500" />
          <span>Immediate Zero-Cost Household Actions</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 bg-black/[0.02] dark:bg-white/[0.03] rounded-2xl border border-black/[0.04] dark:border-white/[0.05]">
            <strong className="text-slate-900 dark:text-zinc-100 block mb-1">1. Damp towel window seals</strong>
            <p className="text-slate-500 dark:text-zinc-400 text-[11px] leading-relaxed">
              Place rolled damp towels along drafty door and window gaps to capture 30% of infiltrating coarse dust.
            </p>
          </div>

          <div className="p-3.5 bg-black/[0.02] dark:bg-white/[0.03] rounded-2xl border border-black/[0.04] dark:border-white/[0.05]">
            <strong className="text-slate-900 dark:text-zinc-100 block mb-1">2. Wet microfiber mopping only</strong>
            <p className="text-slate-500 dark:text-zinc-400 text-[11px] leading-relaxed">
              Avoid dry brooms today. Dry sweeping resuspends settled toxic particulates directly into child breathing height.
            </p>
          </div>

          <div className="p-3.5 bg-black/[0.02] dark:bg-white/[0.03] rounded-2xl border border-black/[0.04] dark:border-white/[0.05]">
            <strong className="text-slate-900 dark:text-zinc-100 block mb-1">3. Pre-ignition kitchen exhaust</strong>
            <p className="text-slate-500 dark:text-zinc-400 text-[11px] leading-relaxed">
              Turn kitchen exhaust on 2 minutes before lighting gas stoves to establish positive exhaust flow against indoor NO2.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
