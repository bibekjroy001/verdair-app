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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Main CPCB AQI Hero Card */}
      <div className="lg:col-span-7 bg-zinc-900 border border-zinc-800 rounded-xl p-5 sm:p-6 shadow-sm flex flex-col justify-between">
        <div>
          {/* Header row */}
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-bold text-zinc-100 tracking-tight">
                  {locationName}
                </h2>
                <span className="text-xs px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 font-mono">
                  {country}
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-1">
                Central Pollution Control Board (CPCB) NAQI standard
              </p>
            </div>

            {/* Inversion Status Badge */}
            <div
              className={`px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 border ${
                isTrapHour
                  ? 'bg-rose-950/60 border-rose-800/80 text-rose-300'
                  : isSolarHour
                  ? 'bg-emerald-950/60 border-emerald-800/80 text-emerald-300'
                  : 'bg-zinc-800 border-zinc-700 text-zinc-300'
              }`}
            >
              {isTrapHour ? (
                <>
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span>Morning trap active</span>
                </>
              ) : isSolarHour ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Solar clean-air window</span>
                </>
              ) : (
                <>
                  <CloudSun className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span>Transitional dispersion</span>
                </>
              )}
            </div>
          </div>

          {/* Large AQI Gauge & Classification */}
          <div className="flex flex-wrap items-baseline gap-4 my-4">
            <div className="flex items-baseline gap-2">
              <span
                className="text-6xl sm:text-7xl font-bold font-mono tabular-nums tracking-tight"
                style={{ color: category.color }}
              >
                {aqi}
              </span>
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400 font-mono">
                NAQI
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
                Primary driver: <strong className="text-zinc-200 font-mono uppercase">{dominantPollutant}</strong>
              </span>
            </div>

            {/* US EPA Comparison Pill */}
            <div className="ml-auto bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-right">
              <span className="text-[11px] text-zinc-400 block">
                US EPA equivalent
              </span>
              <span className="text-sm font-semibold font-mono tabular-nums text-zinc-200">
                {usEpaAqi} AQI
              </span>
            </div>
          </div>

          {/* Health Advisory Alert Banner */}
          <div className={`mt-4 p-3.5 rounded-lg border ${category.bgColor} text-xs flex items-start gap-2.5`}>
            <ShieldAlert className={`w-4 h-4 shrink-0 mt-0.5 ${category.textColor}`} />
            <div>
              <span className="font-semibold block text-zinc-100 mb-0.5">Health guidance:</span>
              <p className="text-zinc-300 leading-relaxed">{category.healthAdvisory}</p>
            </div>
          </div>
        </div>

        {/* Action footer */}
        <div className="mt-5 pt-4 border-t border-zinc-800 flex items-center justify-between">
          <span className="text-xs text-zinc-400 flex items-center gap-1.5">
            <Compass className="w-4 h-4 text-zinc-400" />
            Boundary layer height: <strong className="text-zinc-200 font-mono tabular-nums">{inversion.currentProfile.mixingHeightMeters} m</strong>
          </span>

          <button
            onClick={onOpenReportModal}
            className="px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 text-zinc-300 hover:text-rose-400 text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
            <span>Report incident</span>
          </button>
        </div>
      </div>

      {/* Right Column: Criteria Pollutants & Weather Telemetry */}
      <div className="lg:col-span-5 flex flex-col gap-4">
        {/* Criteria Pollutants Grid */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 shadow-sm flex-1 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold text-zinc-200 flex items-center gap-2">
              <Gauge className="w-4 h-4 text-zinc-400" />
              Criteria pollutants breakdown
            </h3>
            <span className="text-xs text-zinc-400 font-mono">24h sub-index</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* PM2.5 */}
            <div className="p-3 bg-zinc-950 border border-zinc-800 rounded-lg">
              <div className="flex justify-between items-baseline mb-1">
                <span className="text-xs font-semibold text-zinc-200">PM2.5</span>
                <span className="text-[10px] text-zinc-500">Fine dust</span>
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
                <span className="text-xs font-semibold text-zinc-200">PM10</span>
                <span className="text-[10px] text-zinc-500">Coarse dust</span>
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
                <span className="text-xs font-semibold text-zinc-200">NO2</span>
                <span className="text-[10px] text-zinc-500">Combustion</span>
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
                <span className="text-xs font-semibold text-zinc-200">CO</span>
                <span className="text-[10px] text-zinc-500">Exhaust gas</span>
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
              <span>Wind speed</span>
            </div>
            <span className="text-lg font-semibold font-mono tabular-nums text-zinc-100">{windSpeed} km/h</span>
          </div>
        </div>
      </div>
    </div>
  );
};
