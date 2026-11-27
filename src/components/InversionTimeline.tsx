import React, { useState } from 'react';
import { Clock, Layers } from 'lucide-react';
import type { InversionAnalysis, HourlyAtmosphericProfile } from '../utils/inversionEngine';

interface InversionTimelineProps {
  inversion: InversionAnalysis;
}

export const InversionTimeline: React.FC<InversionTimelineProps> = ({ inversion }) => {
  const { hourlyTimeline, currentHour, summaryAdvisory } = inversion;
  const [selectedHour, setSelectedHour] = useState<HourlyAtmosphericProfile>(hourlyTimeline[currentHour]);

  const maxMixingHeight = 1500; // max scale in meters

  return (
    <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6 shadow-xs">
      {/* Weather.com Style Section Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-zinc-100 tracking-tight">
              Today&apos;s Hourly Outlook & Diurnal Inversion
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            Hourly atmospheric boundary layer depth and convective ventilation windows
          </p>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 font-medium">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            <span>Morning Trap (06:00–10:30)</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Solar Clean-Air Window (12:45–15:15)</span>
          </div>
        </div>
      </div>

      {/* Advisory Banner */}
      <div className="my-3.5 p-3 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800/80 flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-blue-600 shrink-0" />
          <span className="text-slate-700 dark:text-zinc-300">
            <strong className="text-slate-900 dark:text-zinc-100 font-mono">Current Hour ({currentHour}:00):</strong> {summaryAdvisory}
          </span>
        </div>
        <span className="hidden sm:inline-block px-2 py-0.5 rounded bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-400 font-mono text-[11px]">
          Planetary Boundary Layer Model
        </span>
      </div>

      {/* 24-Hour Visual Bar Chart (Weather.com Clean Timeline) */}
      <div className="mt-5 mb-2">
        <div className="flex justify-between text-[11px] text-slate-400 font-mono mb-2">
          <span>00:00 (Midnight)</span>
          <span>06:00 (Dawn Trap)</span>
          <span>12:00 (Solar Peak)</span>
          <span>18:00 (Dusk)</span>
          <span>23:00 (Night)</span>
        </div>

        {/* Chart Bars */}
        <div className="grid grid-cols-24 gap-1 sm:gap-1.5 h-36 items-end bg-slate-50 dark:bg-zinc-950 p-2 sm:p-3 rounded-xl border border-slate-200 dark:border-zinc-800">
          {hourlyTimeline.map((item) => {
            const heightPercent = Math.max(14, Math.round((item.mixingHeightMeters / maxMixingHeight) * 100));
            const isCurrent = item.hour === currentHour;
            const isSelected = item.hour === selectedHour.hour;

            let barBg = 'bg-slate-300 dark:bg-zinc-700 hover:bg-slate-400';
            if (item.isMorningTrap) {
              barBg = isSelected || isCurrent ? 'bg-rose-500' : 'bg-rose-400/80 dark:bg-rose-900/80 hover:bg-rose-500';
            } else if (item.isSolarWindow) {
              barBg = isSelected || isCurrent ? 'bg-emerald-500' : 'bg-emerald-400/80 dark:bg-emerald-800/80 hover:bg-emerald-500';
            } else if (item.phase === 'SOLAR_MIXING') {
              barBg = 'bg-blue-400/70 hover:bg-blue-500';
            }

            return (
              <button
                key={item.hour}
                type="button"
                onClick={() => setSelectedHour(item)}
                title={`${item.timeLabel} - Mixing height: ${item.mixingHeightMeters}m`}
                className="relative group flex flex-col justify-end items-center h-full focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                {/* Active "Now" Weather.com Style Elevated Dot */}
                {isCurrent && (
                  <span className="absolute -top-2.5 w-2 h-2 rounded-full bg-blue-600 dark:bg-emerald-400 ring-2 ring-white dark:ring-zinc-900 shadow-xs" />
                )}

                {/* Bar */}
                <div
                  style={{ height: `${heightPercent}%` }}
                  className={`w-full rounded-t-sm transition-colors duration-150 ${barBg} ${
                    isSelected ? 'ring-2 ring-blue-600 dark:ring-emerald-400' : ''
                  }`}
                />
              </button>
            );
          })}
        </div>

        {/* Hour Labels */}
        <div className="grid grid-cols-24 gap-1 sm:gap-1.5 mt-2 text-center">
          {hourlyTimeline.map((item) => (
            <span
              key={item.hour}
              className={`text-[10px] font-mono tabular-nums block ${
                item.hour === currentHour
                  ? 'text-blue-600 dark:text-emerald-400 font-bold'
                  : item.hour % 3 === 0
                  ? 'text-slate-600 dark:text-zinc-400'
                  : 'text-slate-300 dark:text-zinc-600 hidden sm:block'
              }`}
            >
              {item.hour}
            </span>
          ))}
        </div>
      </div>

      {/* Selected Hour Inspection Card */}
      <div className="mt-4 p-4 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center font-mono font-bold text-xs border shadow-2xs ${
              selectedHour.isMorningTrap
                ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-300'
                : selectedHour.isSolarWindow
                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300'
                : 'bg-white dark:bg-zinc-800 text-slate-800 dark:text-zinc-200 border-slate-200 dark:border-zinc-700'
            }`}
          >
            {selectedHour.timeLabel}
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-zinc-100">
                {selectedHour.isMorningTrap
                  ? 'Ground Thermal Inversion Trap Active'
                  : selectedHour.isSolarWindow
                  ? 'Solar Clean-Air Convective Ventilation Window'
                  : selectedHour.phase === 'NOCTURNAL_COOLING'
                  ? 'Nocturnal Shallow Radiation Layer'
                  : 'Atmospheric Transitional Phase'}
              </span>
              {selectedHour.hour === currentHour && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-100 dark:bg-zinc-800 text-blue-700 dark:text-zinc-300 font-semibold font-mono">
                  Now
                </span>
              )}
            </div>

            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Boundary layer depth: <strong className="text-slate-800 dark:text-zinc-200 font-mono">{selectedHour.mixingHeightMeters}m</strong> · Inversion strength: <strong className="text-slate-800 dark:text-zinc-200 font-mono">{selectedHour.inversionStrength}%</strong> · Stability class: <strong className="text-slate-800 dark:text-zinc-200 font-mono">{selectedHour.stabilityClass}</strong>
            </p>
          </div>
        </div>

        {/* Status Pill */}
        <div className="shrink-0 flex items-center gap-2">
          <span className="text-xs text-slate-500 font-medium">Home Guidance:</span>
          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              selectedHour.recommendedOutdoorAction === 'BEST_TIME'
                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                : selectedHour.recommendedOutdoorAction === 'ACCEPTABLE'
                ? 'bg-blue-50 dark:bg-zinc-800 text-blue-700 dark:text-zinc-300 border border-blue-200'
                : selectedHour.recommendedOutdoorAction === 'LIMIT'
                ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300'
                : 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-300'
            }`}
          >
            {selectedHour.recommendedOutdoorAction === 'BEST_TIME'
              ? 'Open Windows Now'
              : selectedHour.recommendedOutdoorAction === 'ACCEPTABLE'
              ? 'Moderate'
              : selectedHour.recommendedOutdoorAction === 'LIMIT'
              ? 'Limit Ventilation'
              : 'Keep Windows Sealed'}
          </span>
        </div>
      </div>
    </div>
  );
};
