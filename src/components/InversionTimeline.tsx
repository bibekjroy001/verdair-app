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
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl">
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-cyan-400" />
            <h3 className="text-lg font-bold text-white tracking-tight">
              Diurnal Boundary Layer & Inversion Radar
            </h3>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Tracking ground thermal traps (shallow boundary layer) vs solar convective vertical venting
          </p>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-rose-950/60 border border-rose-800/60 text-rose-300">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            <span>Morning Trap (06:00-10:30)</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-950/60 border border-emerald-800/60 text-emerald-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>Solar Clean-Air Window (12:45-15:15)</span>
          </div>
        </div>
      </div>

      {/* Advisory Banner */}
      <div className="my-4 p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-cyan-400 shrink-0" />
          <span className="text-slate-300">
            <strong className="text-cyan-300">Current Hour ({currentHour}:00):</strong> {summaryAdvisory}
          </span>
        </div>
        <span className="hidden sm:inline-block px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[11px]">
          Live Physics Model
        </span>
      </div>

      {/* 24-Hour Visual Bar Chart */}
      <div className="mt-6 mb-2">
        <div className="flex justify-between text-[11px] text-slate-500 font-mono mb-2">
          <span>00:00 (Midnight)</span>
          <span>06:00 (Dawn Trap)</span>
          <span>12:00 (Solar Peak)</span>
          <span>18:00 (Dusk Descent)</span>
          <span>23:00 (Night Pool)</span>
        </div>

        {/* Chart Bars */}
        <div className="grid grid-cols-24 gap-1 sm:gap-1.5 h-36 items-end bg-slate-950/80 p-2 sm:p-3 rounded-xl border border-slate-800/80">
          {hourlyTimeline.map((item) => {
            const heightPercent = Math.max(12, Math.round((item.mixingHeightMeters / maxMixingHeight) * 100));
            const isCurrent = item.hour === currentHour;
            const isSelected = item.hour === selectedHour.hour;

            let barBg = 'bg-slate-700 hover:bg-slate-600';
            if (item.isMorningTrap) {
              barBg = isSelected || isCurrent ? 'bg-rose-500' : 'bg-rose-900/80 hover:bg-rose-700';
            } else if (item.isSolarWindow) {
              barBg = isSelected || isCurrent ? 'bg-emerald-400' : 'bg-emerald-800/80 hover:bg-emerald-600';
            } else if (item.phase === 'SOLAR_MIXING') {
              barBg = 'bg-cyan-800 hover:bg-cyan-600';
            }

            return (
              <button
                key={item.hour}
                type="button"
                onClick={() => setSelectedHour(item)}
                title={`${item.timeLabel} - Mixing Height: ${item.mixingHeightMeters}m, Action: ${item.recommendedOutdoorAction}`}
                className="relative group flex flex-col justify-end items-center h-full focus:outline-none"
              >
                {/* Indicator dot for current hour */}
                {isCurrent && (
                  <span className="absolute -top-3 w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" />
                )}

                {/* Bar */}
                <div
                  style={{ height: `${heightPercent}%` }}
                  className={`w-full rounded-t transition-all duration-200 ${barBg} ${
                    isSelected ? 'ring-2 ring-cyan-400 shadow-md shadow-cyan-500/30' : ''
                  }`}
                />
              </button>
            );
          })}
        </div>

        {/* Hour Labels */}
        <div className="grid grid-cols-24 gap-1 sm:gap-1.5 mt-1.5 text-center">
          {hourlyTimeline.map((item) => (
            <span
              key={item.hour}
              className={`text-[9px] font-mono block ${
                item.hour === currentHour
                  ? 'text-cyan-400 font-bold'
                  : item.hour % 3 === 0
                  ? 'text-slate-400'
                  : 'text-slate-600 hidden sm:block'
              }`}
            >
              {item.hour}
            </span>
          ))}
        </div>
      </div>

      {/* Selected Hour Inspection Card */}
      <div className="mt-5 p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm ${
              selectedHour.isMorningTrap
                ? 'bg-rose-950 text-rose-300 border border-rose-800'
                : selectedHour.isSolarWindow
                ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                : 'bg-slate-800 text-slate-200'
            }`}
          >
            {selectedHour.timeLabel}
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-100">
                {selectedHour.isMorningTrap
                  ? 'Ground Thermal Inversion Trap'
                  : selectedHour.isSolarWindow
                  ? 'Solar Clean-Air Convective Window'
                  : selectedHour.phase === 'NOCTURNAL_COOLING'
                  ? 'Nocturnal Shallow Radiation Layer'
                  : 'Atmospheric Transitional Phase'}
              </span>
              {selectedHour.hour === currentHour && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-800">
                  Current Hour
                </span>
              )}
            </div>

            <p className="text-xs text-slate-400 mt-0.5">
              Planetary Boundary Layer Depth:{' '}
              <strong className="text-slate-200 font-mono">{selectedHour.mixingHeightMeters}m</strong> | Inversion
              Resistance: <strong className="text-slate-200 font-mono">{selectedHour.inversionStrength}%</strong> | Stability
              Class: <strong className="text-slate-200 font-mono">{selectedHour.stabilityClass}</strong>
            </p>
          </div>
        </div>

        {/* Recommendation Pill */}
        <div className="shrink-0 flex items-center gap-2">
          <span className="text-xs text-slate-400">Outdoor Safety:</span>
          <span
            className={`px-3 py-1 rounded-lg text-xs font-bold uppercase tracking-wider ${
              selectedHour.recommendedOutdoorAction === 'BEST_TIME'
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                : selectedHour.recommendedOutdoorAction === 'ACCEPTABLE'
                ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40'
                : selectedHour.recommendedOutdoorAction === 'LIMIT'
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
            }`}
          >
            {selectedHour.recommendedOutdoorAction}
          </span>
        </div>
      </div>
    </div>
  );
};
