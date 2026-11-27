import React from 'react';
import { AlertTriangle, CloudSun, Compass, Droplets, Gauge, ShieldAlert, Sun, Wind } from 'lucide-react';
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

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Main CPCB AQI Hero Card */}
      <div className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl relative overflow-hidden flex flex-col justify-between">
        {/* Ambient background glow according to AQI level */}
        <div
          className="absolute -right-16 -top-16 w-56 h-56 rounded-full blur-3xl opacity-20 pointer-events-none"
          style={{ backgroundColor: category.color }}
        />

        <div>
          {/* Header row */}
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                  {locationName}
                </h2>
                <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-medium">
                  {country}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Central Pollution Control Board (CPCB) NAQI Standard
              </p>
            </div>

            {/* Inversion Status Badge */}
            <div
              className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 border shadow-sm ${
                isTrapHour
                  ? 'bg-rose-950/80 border-rose-500/60 text-rose-300 animate-pulse'
                  : isSolarHour
                  ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-300'
                  : 'bg-slate-800/80 border-slate-700 text-slate-300'
              }`}
            >
              {isTrapHour ? (
                <>
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                  <span>Morning Trap Active</span>
                </>
              ) : isSolarHour ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Solar Clean-Air Window</span>
                </>
              ) : (
                <>
                  <CloudSun className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Transitional Dispersion</span>
                </>
              )}
            </div>
          </div>

          {/* Large AQI Gauge & Classification */}
          <div className="flex flex-wrap items-baseline gap-4 my-3">
            <div className="flex items-baseline gap-2">
              <span
                className="text-6xl sm:text-7xl font-black font-mono tracking-tighter"
                style={{ color: category.color }}
              >
                {aqi}
              </span>
              <span className="text-sm font-semibold uppercase tracking-wider text-slate-400">
                NAQI
              </span>
            </div>

            <div className="flex flex-col">
              <span
                className="text-xl sm:text-2xl font-bold"
                style={{ color: category.color }}
              >
                {category.category}
              </span>
              <span className="text-xs text-slate-400">
                Primary Driver: <strong className="text-slate-200 uppercase">{dominantPollutant}</strong>
              </span>
            </div>

            {/* US EPA Comparison Pill */}
            <div className="ml-auto bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-right">
              <span className="text-[10px] text-slate-400 block uppercase tracking-wider">
                US EPA Equivalent
              </span>
              <span className="text-sm font-bold font-mono text-cyan-300">
                {usEpaAqi} AQI
              </span>
            </div>
          </div>

          {/* Health Advisory Alert Banner */}
          <div className={`mt-3 p-3 rounded-xl border ${category.bgColor} text-xs flex items-start gap-2.5`}>
            <ShieldAlert className={`w-4 h-4 shrink-0 mt-0.5 ${category.textColor}`} />
            <div>
              <span className="font-semibold block text-slate-100 mb-0.5">Health Guidance:</span>
              <p className="text-slate-300 leading-relaxed">{category.healthAdvisory}</p>
            </div>
          </div>
        </div>

        {/* Action footer */}
        <div className="mt-5 pt-4 border-t border-slate-800 flex items-center justify-between">
          <span className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-cyan-400" />
            Diurnal Mixing Layer: <strong className="text-slate-200">{inversion.currentProfile.mixingHeightMeters}m</strong>
          </span>

          <button
            onClick={onOpenReportModal}
            className="px-3 py-1.5 bg-rose-950/50 hover:bg-rose-900/60 border border-rose-800/60 text-rose-300 text-xs font-semibold rounded-lg transition flex items-center gap-1.5 shadow-sm"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
            Report Emission Incident
          </button>
        </div>
      </div>

      {/* Right Column: Criteria Pollutants & Weather Telemetry */}
      <div className="lg:col-span-5 flex flex-col gap-4">
        {/* Criteria Pollutants Grid */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl flex-1 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <Gauge className="w-4 h-4 text-cyan-400" />
              Criteria Pollutants Breakdown
            </h3>
            <span className="text-[11px] text-slate-400">24h Weighted Sub-index</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* PM2.5 */}
            <div className="p-3 bg-slate-950/70 border border-slate-800/80 rounded-xl">
              <div className="flex justify-between items-baseline mb-1">
                <span className="text-xs font-semibold text-slate-300">PM2.5</span>
                <span className="text-[10px] text-slate-500 font-mono">Fine Dust</span>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-bold font-mono text-cyan-400">{pm25}</span>
                <span className="text-[10px] text-slate-400">µg/m³</span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Sub-Index:</span>
                <span className="font-semibold text-slate-300">{subIndices.pm25}</span>
              </div>
            </div>

            {/* PM10 */}
            <div className="p-3 bg-slate-950/70 border border-slate-800/80 rounded-xl">
              <div className="flex justify-between items-baseline mb-1">
                <span className="text-xs font-semibold text-slate-300">PM10</span>
                <span className="text-[10px] text-slate-500 font-mono">Coarse Dust</span>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-bold font-mono text-cyan-400">{pm10}</span>
                <span className="text-[10px] text-slate-400">µg/m³</span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Sub-Index:</span>
                <span className="font-semibold text-slate-300">{subIndices.pm10}</span>
              </div>
            </div>

            {/* NO2 */}
            <div className="p-3 bg-slate-950/70 border border-slate-800/80 rounded-xl">
              <div className="flex justify-between items-baseline mb-1">
                <span className="text-xs font-semibold text-slate-300">NO2</span>
                <span className="text-[10px] text-slate-500 font-mono">Diesel Exhaust</span>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-bold font-mono text-teal-400">{no2}</span>
                <span className="text-[10px] text-slate-400">µg/m³</span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Sub-Index:</span>
                <span className="font-semibold text-slate-300">{subIndices.no2}</span>
              </div>
            </div>

            {/* CO */}
            <div className="p-3 bg-slate-950/70 border border-slate-800/80 rounded-xl">
              <div className="flex justify-between items-baseline mb-1">
                <span className="text-xs font-semibold text-slate-300">CO</span>
                <span className="text-[10px] text-slate-500 font-mono">Combustion</span>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-bold font-mono text-emerald-400">{co}</span>
                <span className="text-[10px] text-slate-400">mg/m³</span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Sub-Index:</span>
                <span className="font-semibold text-slate-300">{subIndices.co}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Atmospheric Meteorology Card */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-xl flex items-center justify-around text-center">
          <div>
            <div className="flex items-center justify-center gap-1 text-slate-400 text-xs mb-1">
              <Sun className="w-3.5 h-3.5 text-amber-400" />
              <span>Temp</span>
            </div>
            <span className="text-lg font-bold font-mono text-slate-100">{temperature}°C</span>
          </div>

          <div className="h-8 w-px bg-slate-800" />

          <div>
            <div className="flex items-center justify-center gap-1 text-slate-400 text-xs mb-1">
              <Droplets className="w-3.5 h-3.5 text-blue-400" />
              <span>Humidity</span>
            </div>
            <span className="text-lg font-bold font-mono text-slate-100">{humidity}%</span>
          </div>

          <div className="h-8 w-px bg-slate-800" />

          <div>
            <div className="flex items-center justify-center gap-1 text-slate-400 text-xs mb-1">
              <Wind className="w-3.5 h-3.5 text-cyan-400" />
              <span>Wind Speed</span>
            </div>
            <span className="text-lg font-bold font-mono text-slate-100">{windSpeed} km/h</span>
          </div>
        </div>
      </div>
    </div>
  );
};
