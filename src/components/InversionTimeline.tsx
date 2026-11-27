import React, { useState } from 'react';
import { Clock, Layers } from 'lucide-react';
import type { InversionAnalysis, HourlyAtmosphericProfile } from '../utils/inversionEngine';

interface InversionTimelineProps {
  inversion: InversionAnalysis;
}

export const InversionTimeline: React.FC<InversionTimelineProps> = ({ inversion }) => {
  const { hourlyTimeline, currentHour, summaryAdvisory } = inversion;
  const [selectedHour, setSelectedHour] = useState<HourlyAtmosphericProfile>(hourlyTimeline[currentHour]);

  const maxMixingHeight = 1500;

  return (
    <div className="backdrop-blur-xl bg-white/80 dark:bg-zinc-900/80 border border-black/[0.06] dark:border-white/[0.08] rounded-3xl p-5 sm:p-6 shadow-sm">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-black/[0.05] dark:border-white/[0.06]">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-blue-500" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">
              24-Hour Boundary Layer & Diurnal Inversion
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            Hourly mixing depth and convective ventilation windows
          </p>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            <span>Morning Trap (06:00–10:30)</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>Solar Window (12:45–15:15)</span>
          </div>
        </div>
      </div>

      {/* Advisory Pill */}
      <div className="my-3.5 p-3 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.05] flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-blue-500 shrink-0" />
          <span className="text-slate-700 dark:text-zinc-300">
            <strong className="text-slate-900 dark:text-white font-mono">{currentHour}:00:</strong> {summaryAdvisory}
          </span>
        </div>
      </div>

      {/* 24-Hour Visual Bar Chart */}
      <div className="mt-4 mb-2">
        <div className="grid grid-cols-24 gap-1 sm:gap-1.5 h-32 items-end bg-black/[0.02] dark:bg-white/[0.03] p-2.5 sm:p-3 rounded-2xl border border-black/[0.04] dark:border-white/[0.05]">
          {hourlyTimeline.map((item) => {
            const heightPercent = Math.max(14, Math.round((item.mixingHeightMeters / maxMixingHeight) * 100));
            const isCurrent = item.hour === currentHour;
            const isSelected = item.hour === selectedHour.hour;

            let barBg = 'bg-slate-300 dark:bg-zinc-700 hover:bg-slate-400';
            if (item.isMorningTrap) {
              barBg = isSelected || isCurrent ? 'bg-rose-500' : 'bg-rose-400/80 dark:bg-rose-800/80 hover:bg-rose-500';
            } else if (item.isSolarWindow) {
              barBg = isSelected || isCurrent ? 'bg-emerald-500' : 'bg-emerald-400/80 dark:bg-emerald-700/80 hover:bg-emerald-500';
            } else if (item.phase === 'SOLAR_MIXING') {
              barBg = 'bg-blue-400/80 hover:bg-blue-500';
            }

            return (
              <button
                key={item.hour}
                type="button"
                onClick={() => setSelectedHour(item)}
                title={`${item.timeLabel} - Mixing height: ${item.mixingHeightMeters}m`}
                className="relative group flex flex-col justify-end items-center h-full focus:outline-none cursor-pointer"
              >
                {isCurrent && (
                  <span className="absolute -top-2 w-1.5 h-1.5 rounded-full bg-blue-500 ring-2 ring-white dark:ring-zinc-900" />
                )}

                <div
                  style={{ height: `${heightPercent}%` }}
                  className={`w-full rounded-t-sm transition-colors duration-150 ${barBg} ${
                    isSelected ? 'ring-2 ring-blue-500' : ''
                  }`}
                />
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-24 gap-1 sm:gap-1.5 mt-2 text-center">
          {hourlyTimeline.map((item) => (
            <span
              key={item.hour}
              className={`text-[10px] font-mono tabular-nums block ${
                item.hour === currentHour
                  ? 'text-blue-600 dark:text-blue-400 font-bold'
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
      <div className="mt-3 p-3.5 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.05] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono font-semibold text-xs border ${
              selectedHour.isMorningTrap
                ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20'
                : selectedHour.isSolarWindow
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20'
                : 'bg-white dark:bg-zinc-800 text-slate-800 dark:text-zinc-200 border-black/[0.05] dark:border-white/[0.08]'
            }`}
          >
            {selectedHour.timeLabel}
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                {selectedHour.isMorningTrap
                  ? 'Ground Inversion Trap'
                  : selectedHour.isSolarWindow
                  ? 'Solar Clean-Air Convective Window'
                  : 'Atmospheric Transitional Phase'}
              </span>
              {selectedHour.hour === currentHour && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 font-medium">
                  Now
                </span>
              )}
            </div>

            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Depth: <strong className="text-slate-800 dark:text-zinc-200 font-mono">{selectedHour.mixingHeightMeters}m</strong> · Inversion: <strong className="text-slate-800 dark:text-zinc-200 font-mono">{selectedHour.inversionStrength}%</strong>
            </p>
          </div>
        </div>

        <div className="shrink-0 flex items-center gap-2">
          <span
            className={`px-3 py-1 rounded-full text-xs font-medium ${
              selectedHour.recommendedOutdoorAction === 'BEST_TIME'
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20'
                : selectedHour.recommendedOutdoorAction === 'ACCEPTABLE'
                ? 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20'
                : selectedHour.recommendedOutdoorAction === 'LIMIT'
                ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20'
                : 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20'
            }`}
          >
            {selectedHour.recommendedOutdoorAction === 'BEST_TIME'
              ? 'Open Windows Now'
              : selectedHour.recommendedOutdoorAction === 'ACCEPTABLE'
              ? 'Moderate Ventilation'
              : selectedHour.recommendedOutdoorAction === 'LIMIT'
              ? 'Limit Ventilation'
              : 'Keep Windows Sealed'}
          </span>
        </div>
      </div>
    </div>
  );
};
