import React from 'react';
import { AlertTriangle, Gauge, Sun, Lock, CheckCircle2, HeartPulse, Sparkles } from 'lucide-react';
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
  const { aqiResult, pm25, pm10, no2, co, temperature, humidity, windSpeed, locationName, country, timestamp } = metrics;
  const { aqi, category, dominantPollutant, usEpaAqi } = aqiResult;
  const isTrapHour = inversion.currentProfile.isMorningTrap;
  const isSolarHour = inversion.currentProfile.isSolarWindow;
  const isSevereEmergency = aqi >= 301;

  // Format timestamp like Weather.com ("As of 9:30 pm IST")
  const formattedTime = new Date(timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });

  // Circular gauge calculations (80px ring)
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const aqiClamped = Math.min(500, Math.max(0, aqi));
  const strokeDashoffset = circumference - (aqiClamped / 500) * circumference;

  return (
    <div className="space-y-4">
      {/* 1. Weather.com Section Title & Metadata Row */}
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 pb-1">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            {locationName} Air Quality & Weather
          </h1>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            {locationName}, {country} · As of {formattedTime} ·{' '}
            <button
              onClick={onImproveLocation}
              className="text-[#1B4DE4] dark:text-blue-400 hover:underline font-medium focus:outline-none"
            >
              Improve location precision
            </button>
          </p>
        </div>

        <span className="text-[11px] font-mono font-medium text-slate-500 dark:text-zinc-400">
          CPCB NAQI Standard
        </span>
      </div>

      {/* 2. Weather.com Severe Weather / Inversion Alert Banner */}
      <div
        className={`rounded-2xl border p-4 shadow-xs transition-all ${
          isTrapHour || isSevereEmergency
            ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-950 dark:text-rose-200'
            : isSolarHour
            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-950 dark:text-emerald-200'
            : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900 text-amber-950 dark:text-amber-200'
        }`}
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`p-2 rounded-xl shrink-0 mt-0.5 ${
                isTrapHour || isSevereEmergency
                  ? 'bg-rose-600 text-white'
                  : isSolarHour
                  ? 'bg-emerald-600 text-white'
                  : 'bg-amber-600 text-white'
              }`}
            >
              {isTrapHour || isSevereEmergency ? (
                <Lock className="w-5 h-5 stroke-[2]" />
              ) : isSolarHour ? (
                <CheckCircle2 className="w-5 h-5 stroke-[2]" />
              ) : (
                <AlertTriangle className="w-5 h-5 stroke-[2]" />
              )}
            </div>

            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-black/10 dark:bg-white/10 font-mono">
                  {isTrapHour ? 'Smog Trap Active' : isSolarHour ? 'Safe Ventilation Window' : 'Caution Advised'}
                </span>
                {isSevereEmergency && (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-rose-600 text-white">
                    Emergency Levels
                  </span>
                )}
              </div>

              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-zinc-100">
                {isTrapHour
                  ? 'Keep Outdoor Windows & Doors Tightly Sealed'
                  : isSolarHour
                  ? 'Safe to Cross-Ventilate Home Now Before 3:15 PM'
                  : 'Keep Outdoor Windows Closed; Filter Indoor Air'}
              </h2>

              <p className="text-xs text-slate-700 dark:text-zinc-300 mt-0.5 leading-relaxed">
                {isTrapHour
                  ? `Ground-level thermal inversion is trapping smoke in a shallow ${inversion.currentProfile.mixingHeightMeters}m boundary layer. Opening windows now will poison indoor air. Next safe convective window: ${inversion.solarWindow.startHour}:00.`
                  : isSolarHour
                  ? 'Solar insolation has broken the ground smog cap. Ventilate rooms for 30–45 mins to flush indoor CO2 before inversion traps return.'
                  : `Ambient PM2.5 is high (${pm25} µg/m³). Keep toddlers, asthmatics, and seniors indoors. Wear N95 respirator if stepping out.`}
              </p>
            </div>
          </div>

          <button
            onClick={onOpenReportModal}
            className="px-3.5 py-1.5 bg-white dark:bg-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-700 border border-slate-300 dark:border-zinc-700 text-slate-800 dark:text-zinc-200 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 shrink-0 shadow-2xs"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
            <span>Report Smoke</span>
          </button>
        </div>
      </div>

      {/* 3. Main Grid (Atmospheric Hero Card + 2-Column Telemetry + Right Rail) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Atmospheric Hero Card & Telemetry Grid (7 cols) */}
        <div className="lg:col-span-8 space-y-4">
          {/* Weather.com Atmospheric Hero Card (Indigo/Slate Gradient) */}
          <div className="bg-gradient-to-br from-[#181E36] via-[#242C4C] to-[#1A1F36] rounded-2xl p-6 sm:p-7 text-white shadow-md relative overflow-hidden">
            {/* Condition badge & Dominant Pollutant */}
            <div className="flex items-center justify-between gap-3 mb-4">
              <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/10 backdrop-blur-xs text-white border border-white/20">
                {category.category} Air Quality
              </span>
              <span className="text-xs font-mono font-semibold text-emerald-300 bg-black/30 px-2.5 py-1 rounded-md border border-white/10">
                Primary: {dominantPollutant.toUpperCase()}
              </span>
            </div>

            {/* Giant Primary Figure & Condition Description */}
            <div className="flex flex-wrap items-baseline justify-between gap-4 my-2">
              <div className="flex items-baseline gap-3">
                <span className="text-7xl sm:text-8xl font-black font-mono tracking-tighter leading-none">
                  {aqi}
                </span>
                <div className="flex flex-col">
                  <span className="text-xs font-bold uppercase tracking-widest text-slate-300 font-mono">
                    CPCB NAQI
                  </span>
                  <span className="text-base sm:text-lg font-semibold text-slate-100">
                    {category.category}
                  </span>
                </div>
              </div>

              {/* Weather Condition Icon & Temp */}
              <div className="text-right">
                <div className="flex items-center justify-end gap-2">
                  <Sun className="w-8 h-8 text-amber-400 stroke-[2]" />
                  <span className="text-3xl font-bold font-mono">{temperature}°C</span>
                </div>
                <span className="text-xs text-slate-300 block mt-0.5">
                  Humidity {humidity}% · Wind {windSpeed} km/h
                </span>
              </div>
            </div>

            {/* Weather.com Style Pipe-Separated Sub-Metrics Bar */}
            <div className="mt-5 pt-4 border-t border-white/15 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-200">
              <div>
                <span className="text-slate-400">PM2.5: </span>
                <strong className="text-white font-mono">{pm25} µg/m³</strong>
              </div>
              <span className="text-white/30 hidden sm:inline">|</span>
              <div>
                <span className="text-slate-400">PM10: </span>
                <strong className="text-white font-mono">{pm10} µg/m³</strong>
              </div>
              <span className="text-white/30 hidden sm:inline">|</span>
              <div>
                <span className="text-slate-400">US EPA Equiv: </span>
                <strong className="text-white font-mono">{usEpaAqi} AQI</strong>
              </div>
              <span className="text-white/30 hidden sm:inline">|</span>
              <div>
                <span className="text-slate-400">Boundary Layer: </span>
                <strong className="text-white font-mono">{inversion.currentProfile.mixingHeightMeters}m</strong>
              </div>
            </div>
          </div>

          {/* "Weather & Air Quality Today" 2-Column Telemetry Grid Card */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800 mb-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                <Gauge className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Air Quality & Weather Today in {locationName}
              </h3>
              <span className="text-xs text-slate-500 font-mono">Live Sensor Grid</span>
            </div>

            {/* 2-Column Row-Separated Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 text-xs">
              {/* Row 1: PM2.5 & PM10 */}
              <div className="flex items-center justify-between py-2.5 border-b border-slate-100 dark:border-zinc-800">
                <span className="text-slate-600 dark:text-zinc-400 font-medium">PM2.5 (Fine Combustion Dust)</span>
                <span className="font-mono font-bold text-slate-900 dark:text-zinc-100">{pm25} µg/m³</span>
              </div>
              <div className="flex items-center justify-between py-2.5 border-b border-slate-100 dark:border-zinc-800">
                <span className="text-slate-600 dark:text-zinc-400 font-medium">PM10 (Coarse Roadway Dust)</span>
                <span className="font-mono font-bold text-slate-900 dark:text-zinc-100">{pm10} µg/m³</span>
              </div>

              {/* Row 2: NO2 & CO */}
              <div className="flex items-center justify-between py-2.5 border-b border-slate-100 dark:border-zinc-800">
                <span className="text-slate-600 dark:text-zinc-400 font-medium">NO2 (Vehicular Exhaust)</span>
                <span className="font-mono font-bold text-slate-900 dark:text-zinc-100">{no2} µg/m³</span>
              </div>
              <div className="flex items-center justify-between py-2.5 border-b border-slate-100 dark:border-zinc-800">
                <span className="text-slate-600 dark:text-zinc-400 font-medium">CO (Carbon Monoxide)</span>
                <span className="font-mono font-bold text-slate-900 dark:text-zinc-100">{co} mg/m³</span>
              </div>

              {/* Row 3: Temperature & Humidity */}
              <div className="flex items-center justify-between py-2.5 border-b border-slate-100 dark:border-zinc-800">
                <span className="text-slate-600 dark:text-zinc-400 font-medium">Ambient Temperature</span>
                <span className="font-mono font-bold text-slate-900 dark:text-zinc-100">{temperature}°C</span>
              </div>
              <div className="flex items-center justify-between py-2.5 border-b border-slate-100 dark:border-zinc-800">
                <span className="text-slate-600 dark:text-zinc-400 font-medium">Relative Humidity</span>
                <span className="font-mono font-bold text-slate-900 dark:text-zinc-100">{humidity}%</span>
              </div>

              {/* Row 4: Wind & Planetary Boundary Layer */}
              <div className="flex items-center justify-between py-2.5 border-b border-slate-100 dark:border-zinc-800">
                <span className="text-slate-600 dark:text-zinc-400 font-medium">Wind Velocity</span>
                <span className="font-mono font-bold text-slate-900 dark:text-zinc-100">{windSpeed} km/h</span>
              </div>
              <div className="flex items-center justify-between py-2.5 border-b border-slate-100 dark:border-zinc-800">
                <span className="text-slate-600 dark:text-zinc-400 font-medium">Boundary Layer Height</span>
                <span className="font-mono font-bold text-slate-900 dark:text-zinc-100">{inversion.currentProfile.mixingHeightMeters} meters</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Rail Column: Circular NAQI Ring Gauge & Health Cards (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Weather.com Style Circular Ring Gauge Card */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                  Air Quality Index
                </h3>
                <span className="text-xs text-slate-400">Scale 0–500</span>
              </div>

              {/* Ring Gauge & Status */}
              <div className="flex items-center gap-4 my-2">
                <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
                  <svg className="w-20 h-20 transform -rotate-90">
                    <circle
                      cx="40"
                      cy="40"
                      r={radius}
                      stroke="currentColor"
                      strokeWidth="7"
                      fill="transparent"
                      className="text-slate-100 dark:text-zinc-800"
                    />
                    <circle
                      cx="40"
                      cy="40"
                      r={radius}
                      stroke={category.color}
                      strokeWidth="7"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeDashoffset}
                      strokeLinecap="round"
                      fill="transparent"
                      className="transition-all duration-1000 ease-out"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-xl font-bold font-mono text-slate-900 dark:text-zinc-100">
                      {aqi}
                    </span>
                    <span className="text-[9px] font-mono text-slate-400">AQI</span>
                  </div>
                </div>

                <div>
                  <span
                    className="text-base font-bold block"
                    style={{ color: category.color }}
                  >
                    {category.category}
                  </span>
                  <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5 leading-snug">
                    {category.healthAdvisory}
                  </p>
                </div>
              </div>
            </div>

            {/* Doctor Alert Pill */}
            {isSevereEmergency && (
              <div className="mt-3 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex items-center gap-2 text-xs text-rose-800 dark:text-rose-300">
                <HeartPulse className="w-4 h-4 text-rose-600 shrink-0" />
                <span className="font-semibold leading-tight">Pediatric Alert: Keep asthma rescue inhalers warm & near.</span>
              </div>
            )}
          </div>

          {/* 3 Immediate Zero-Cost Steps Card */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-xs">
            <h3 className="text-xs font-bold text-slate-900 dark:text-zinc-100 flex items-center gap-1.5 uppercase tracking-wider mb-3">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>3 Immediate Zero-Cost Steps</span>
            </h3>

            <div className="space-y-2.5 text-xs">
              <div className="p-2.5 bg-slate-50 dark:bg-zinc-950 rounded-xl border border-slate-100 dark:border-zinc-800">
                <strong className="text-slate-900 dark:text-zinc-200 block mb-0.5">1. Wet towel window seals</strong>
                <p className="text-slate-600 dark:text-zinc-400 text-[11px] leading-tight">
                  Place rolled damp cotton towels on window and door gaps. Traps 30% of coarse dust before entering.
                </p>
              </div>

              <div className="p-2.5 bg-slate-50 dark:bg-zinc-950 rounded-xl border border-slate-100 dark:border-zinc-800">
                <strong className="text-slate-900 dark:text-zinc-200 block mb-0.5">2. Wet mopping only</strong>
                <p className="text-slate-600 dark:text-zinc-400 text-[11px] leading-tight">
                  Never use dry brooms today. Dry sweeping kicks toxic settled fine particulates back into child breathing height.
                </p>
              </div>

              <div className="p-2.5 bg-slate-50 dark:bg-zinc-950 rounded-xl border border-slate-100 dark:border-zinc-800">
                <strong className="text-slate-900 dark:text-zinc-200 block mb-0.5">3. 2-Min pre-ignition kitchen fan</strong>
                <p className="text-slate-600 dark:text-zinc-400 text-[11px] leading-tight">
                  Turn kitchen exhaust on 2 minutes before lighting gas stove to prevent indoor NO2 spikes.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
