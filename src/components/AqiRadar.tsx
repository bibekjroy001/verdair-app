import React from 'react';
import { AlertTriangle, Droplets, Gauge, ShieldAlert, Sun, Wind, Lock, CheckCircle2, HeartPulse, Sparkles } from 'lucide-react';
import type { AirQualityMetrics } from '../services/openMeteoService';
import type { InversionAnalysis } from '../utils/inversionEngine';

interface AqiRadarProps {
  metrics: AirQualityMetrics;
  inversion: InversionAnalysis;
  onOpenReportModal: () => void;
}

export const AqiRadar: React.FC<AqiRadarProps> = ({ metrics, inversion, onOpenReportModal }) => {
  const { aqiResult, pm25, pm10, no2, co, temperature, humidity, windSpeed, locationName, country } = metrics;
  const { aqi, category, dominantPollutant, usEpaAqi, subIndices } = aqiResult;
  const isTrapHour = inversion.currentProfile.isMorningTrap;
  const isSolarHour = inversion.currentProfile.isSolarWindow;

  // Severe alert threshold for medical caution
  const isSevereEmergency = aqi >= 301;

  return (
    <div className="flex flex-col gap-5">
      {/* 1. SEVERE USER EMERGENCY DECISION BANNER (Plain Words for Non-Tech Families) */}
      <div
        className={`rounded-xl border p-4 sm:p-5 shadow-sm transition-all ${
          isTrapHour || isSevereEmergency
            ? 'bg-rose-950/40 border-rose-800/80'
            : isSolarHour
            ? 'bg-emerald-950/40 border-emerald-800/80'
            : 'bg-zinc-900 border-zinc-800'
        }`}
      >
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`p-2.5 rounded-xl shrink-0 mt-0.5 ${
                isTrapHour || isSevereEmergency
                  ? 'bg-rose-900/60 text-rose-300 border border-rose-700/80'
                  : isSolarHour
                  ? 'bg-emerald-900/60 text-emerald-300 border border-emerald-700/80'
                  : 'bg-zinc-800 text-zinc-300'
              }`}
            >
              {isTrapHour || isSevereEmergency ? (
                <Lock className="w-6 h-6 stroke-[2]" />
              ) : isSolarHour ? (
                <CheckCircle2 className="w-6 h-6 stroke-[2]" />
              ) : (
                <Wind className="w-6 h-6 stroke-[2]" />
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="text-xs font-mono uppercase px-2 py-0.5 rounded bg-black/40 border border-white/10 font-semibold tracking-wider text-zinc-300">
                  Immediate Home Action
                </span>
                <span
                  className={`text-xs font-semibold px-2 py-0.5 rounded ${
                    isTrapHour || isSevereEmergency
                      ? 'bg-rose-900/80 text-rose-200'
                      : isSolarHour
                      ? 'bg-emerald-900/80 text-emerald-200'
                      : 'bg-zinc-800 text-zinc-300'
                  }`}
                >
                  {isTrapHour
                    ? 'Smog Trap Active'
                    : isSolarHour
                    ? 'Safe Ventilation Window'
                    : 'Transitional Period'}
                </span>
              </div>

              <h2 className="text-lg sm:text-xl font-bold text-zinc-100 tracking-tight">
                {isTrapHour
                  ? 'Keep All Windows & Doors Tightly Shut Right Now'
                  : isSolarHour
                  ? 'Safe To Open Windows & Air Out Your Home Now'
                  : 'Keep Outdoor Windows Closed; Ventilate Interior Rooms'}
              </h2>

              <p className="text-xs sm:text-sm text-zinc-300 mt-1 max-w-3xl leading-relaxed">
                {isTrapHour
                  ? `Ground-level thermal inversion is trapping deadly combustion smoke and PM2.5 in a shallow ${inversion.currentProfile.mixingHeightMeters}m layer. Opening windows now will pollute your indoor air. Next safe clean-air window: ${inversion.solarWindow.startHour}:00.`
                  : isSolarHour
                  ? 'Solar warmth has temporarily broken the ground smog lid. Cross-ventilate your home for 30–45 minutes to flush out toxic indoor CO2 before the nocturnal inversion cap returns at 16:30.'
                  : `Ambient PM2.5 is elevated (${pm25} µg/m³). Avoid outdoor exposure for toddlers, asthmatics, and seniors. Rely on indoor filtration or wet impingement curtains.`}
              </p>
            </div>
          </div>

          {/* Quick Doctor / Frugal Hack Action Buttons */}
          <div className="flex items-center gap-2 w-full md:w-auto shrink-0 pt-2 md:pt-0">
            {isSevereEmergency && (
              <div className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-900/80 border border-rose-700 text-rose-100 text-xs font-medium">
                <HeartPulse className="w-4 h-4 text-rose-300 shrink-0" />
                <span>Keep inhalers ready</span>
              </div>
            )}
            <button
              onClick={onOpenReportModal}
              className="px-3.5 py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 text-zinc-200 hover:text-rose-400 text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 whitespace-nowrap"
            >
              <AlertTriangle className="w-4 h-4 text-rose-400" />
              <span>Report Local Smoke</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. MAIN TELEMETRY GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main CPCB AQI Card */}
        <div className="lg:col-span-7 bg-zinc-900 border border-zinc-800 rounded-xl p-5 sm:p-6 shadow-sm flex flex-col justify-between">
          <div>
            {/* Header row */}
            <div className="flex items-start justify-between gap-4 mb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-xl sm:text-2xl font-bold text-zinc-100 tracking-tight">
                    {locationName}
                  </h3>
                  <span className="text-xs px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 font-mono">
                    {country}
                  </span>
                </div>
                <p className="text-xs text-zinc-400 mt-0.5">
                  National Air Quality Index (NAQI) & real-time telemetry
                </p>
              </div>

              {/* Dominant Pollutant Badge */}
              <div className="text-right">
                <span className="text-[11px] text-zinc-400 block">Dominant Pollutant</span>
                <span className="text-xs font-mono font-bold text-emerald-400 uppercase bg-zinc-950 px-2.5 py-1 rounded border border-zinc-800">
                  {dominantPollutant}
                </span>
              </div>
            </div>

            {/* Large AQI Number & Category */}
            <div className="flex flex-wrap items-baseline gap-4 my-4">
              <div className="flex items-baseline gap-2">
                <span
                  className="text-6xl sm:text-7xl font-bold font-mono tabular-nums tracking-tight"
                  style={{ color: category.color }}
                >
                  {aqi}
                </span>
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400 font-mono">
                  AQI
                </span>
              </div>

              <div className="flex flex-col">
                <span
                  className="text-xl sm:text-2xl font-semibold"
                  style={{ color: category.color }}
                >
                  {category.category}
                </span>
                <span className="text-xs text-zinc-400">
                  US EPA standard: <strong className="text-zinc-200 font-mono">{usEpaAqi} AQI</strong>
                </span>
              </div>
            </div>

            {/* Health Advisory Alert Banner */}
            <div className={`mt-3 p-3.5 rounded-lg border ${category.bgColor} text-xs flex items-start gap-2.5`}>
              <ShieldAlert className={`w-4 h-4 shrink-0 mt-0.5 ${category.textColor}`} />
              <div>
                <span className="font-semibold block text-zinc-100 mb-0.5">Clinical health advisory:</span>
                <p className="text-zinc-300 leading-relaxed">{category.healthAdvisory}</p>
              </div>
            </div>
          </div>

          {/* 3 Immediate Zero-Cost Actions Box (For everyday families) */}
          <div className="mt-5 pt-4 border-t border-zinc-800">
            <span className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5 mb-2.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>3 immediate zero-cost protective steps for your home:</span>
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <div className="p-2.5 bg-zinc-950 border border-zinc-800 rounded-lg">
                <strong className="text-zinc-200 block mb-0.5">1. Wet towel cracks</strong>
                <span className="text-zinc-400 text-[11px] leading-tight block">
                  Hang damp towels at window and door gaps. Traps 30% of coarse dust via moisture diffusion.
                </span>
              </div>
              <div className="p-2.5 bg-zinc-950 border border-zinc-800 rounded-lg">
                <strong className="text-zinc-200 block mb-0.5">2. Wet mopping only</strong>
                <span className="text-zinc-400 text-[11px] leading-tight block">
                  Never use dry brooms today. Dry sweeping re-suspends settled toxic particles back into breathing height.
                </span>
              </div>
              <div className="p-2.5 bg-zinc-950 border border-zinc-800 rounded-lg">
                <strong className="text-zinc-200 block mb-0.5">3. Kitchen fan pre-run</strong>
                <span className="text-zinc-400 text-[11px] leading-tight block">
                  Turn kitchen exhaust on 2 minutes before lighting gas stove to prevent indoor NO2 spikes.
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Criteria Pollutants & Weather Telemetry */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* Criteria Pollutants Grid */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 shadow-sm flex-1 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-semibold text-zinc-200 flex items-center gap-2">
                <Gauge className="w-4 h-4 text-zinc-400" />
                Live criteria pollutants
              </h4>
              <span className="text-[11px] text-zinc-400 font-mono">Real-time sensor</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* PM2.5 */}
              <div className="p-3 bg-zinc-950 border border-zinc-800 rounded-lg">
                <div className="flex justify-between items-baseline mb-1">
                  <span className="text-xs font-semibold text-zinc-200">PM2.5 (Fine)</span>
                  <span className="text-[10px] text-rose-400 font-medium">Deep lungs</span>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-semibold font-mono tabular-nums text-zinc-100">{pm25}</span>
                  <span className="text-xs text-zinc-400">µg/m³</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-xs">
                  <span className="text-zinc-500">Sub-index:</span>
                  <span className="font-mono tabular-nums font-semibold text-zinc-300">{subIndices.pm25}</span>
                </div>
              </div>

              {/* PM10 */}
              <div className="p-3 bg-zinc-950 border border-zinc-800 rounded-lg">
                <div className="flex justify-between items-baseline mb-1">
                  <span className="text-xs font-semibold text-zinc-200">PM10 (Dust)</span>
                  <span className="text-[10px] text-amber-400 font-medium">Throat/nose</span>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-semibold font-mono tabular-nums text-zinc-100">{pm10}</span>
                  <span className="text-xs text-zinc-400">µg/m³</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-xs">
                  <span className="text-zinc-500">Sub-index:</span>
                  <span className="font-mono tabular-nums font-semibold text-zinc-300">{subIndices.pm10}</span>
                </div>
              </div>

              {/* NO2 */}
              <div className="p-3 bg-zinc-950 border border-zinc-800 rounded-lg">
                <div className="flex justify-between items-baseline mb-1">
                  <span className="text-xs font-semibold text-zinc-200">NO2 (Vehicular)</span>
                  <span className="text-[10px] text-zinc-400">Exhaust</span>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-semibold font-mono tabular-nums text-zinc-100">{no2}</span>
                  <span className="text-xs text-zinc-400">µg/m³</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-xs">
                  <span className="text-zinc-500">Sub-index:</span>
                  <span className="font-mono tabular-nums font-semibold text-zinc-300">{subIndices.no2}</span>
                </div>
              </div>

              {/* CO */}
              <div className="p-3 bg-zinc-950 border border-zinc-800 rounded-lg">
                <div className="flex justify-between items-baseline mb-1">
                  <span className="text-xs font-semibold text-zinc-200">CO (Gas)</span>
                  <span className="text-[10px] text-zinc-400">Combustion</span>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-semibold font-mono tabular-nums text-zinc-100">{co}</span>
                  <span className="text-xs text-zinc-400">mg/m³</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-xs">
                  <span className="text-zinc-500">Sub-index:</span>
                  <span className="font-mono tabular-nums font-semibold text-zinc-300">{subIndices.co}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Atmospheric Meteorology Card */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 shadow-sm flex items-center justify-around text-center">
            <div>
              <div className="flex items-center justify-center gap-1 text-zinc-400 text-xs mb-1">
                <Sun className="w-3.5 h-3.5 text-zinc-400" />
                <span>Temp</span>
              </div>
              <span className="text-lg font-semibold font-mono tabular-nums text-zinc-100">{temperature}°C</span>
            </div>

            <div className="h-8 w-px bg-zinc-800" />

            <div>
              <div className="flex items-center justify-center gap-1 text-zinc-400 text-xs mb-1">
                <Droplets className="w-3.5 h-3.5 text-zinc-400" />
                <span>Humidity</span>
              </div>
              <span className="text-lg font-semibold font-mono tabular-nums text-zinc-100">{humidity}%</span>
            </div>

            <div className="h-8 w-px bg-zinc-800" />

            <div>
              <div className="flex items-center justify-center gap-1 text-zinc-400 text-xs mb-1">
                <Wind className="w-3.5 h-3.5 text-zinc-400" />
                <span>Wind</span>
              </div>
              <span className="text-lg font-semibold font-mono tabular-nums text-zinc-100">{windSpeed} km/h</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
