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
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 sm:p-6 shadow-sm">
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-zinc-300" />
            <h3 className="text-base sm:text-lg font-bold text-zinc-100 tracking-tight">
              Diurnal boundary layer & inversion radar
            </h3>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Tracking ground thermal traps versus solar convective vertical venting
          </p>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-950/50 border border-rose-800/60 text-rose-300">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            <span>Morning trap (06:00–10:30)</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-950/50 border border-emerald-800/60 text-emerald-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>Solar clean-air window (12:45–15:15)</span>
          </div>
        </div>
      </div>

      {/* Advisory Banner */}
      <div className="my-4 p-3.5 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-zinc-400 shrink-0" />
          <span className="text-zinc-300">
            <strong className="text-zinc-100 font-mono">Current hour ({currentHour}:00):</strong> {summaryAdvisory}
          </span>
        </div>
        <span className="hidden sm:inline-block px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono text-[11px]">
          Physics model
        </span>
      </div>

      {/* 24-Hour Visual Bar Chart */}
      <div className="mt-6 mb-2">
        <div className="flex justify-between text-xs text-zinc-500 font-mono mb-2">
          <span>00:00 (Midnight)</span>
          <span>06:00 (Dawn trap)</span>
          <span>12:00 (Solar peak)</span>
          <span>18:00 (Dusk)</span>
          <span>23:00 (Night)</span>
        </div>

        {/* Chart Bars */}
        <div className="grid grid-cols-24 gap-1 sm:gap-1.5 h-36 items-end bg-zinc-950 p-2 sm:p-3 rounded-lg border border-zinc-800">
          {hourlyTimeline.map((item) => {
            const heightPercent = Math.max(12, Math.round((item.mixingHeightMeters / maxMixingHeight) * 100));
            const isCurrent = item.hour === currentHour;
            const isSelected = item.hour === selectedHour.hour;

            let barBg = 'bg-zinc-700 hover:bg-zinc-600';
            if (item.isMorningTrap) {
              barBg = isSelected || isCurrent ? 'bg-rose-500' : 'bg-rose-900/80 hover:bg-rose-700';
            } else if (item.isSolarWindow) {
              barBg = isSelected || isCurrent ? 'bg-emerald-400' : 'bg-emerald-800/80 hover:bg-emerald-600';
            } else if (item.phase === 'SOLAR_MIXING') {
              barBg = 'bg-zinc-600 hover:bg-zinc-500';
            }

            return (
              <button
                key={item.hour}
                type="button"
                onClick={() => setSelectedHour(item)}
                title={`${item.timeLabel} - Mixing height: ${item.mixingHeightMeters}m, Action: ${item.recommendedOutdoorAction}`}
                className="relative group flex flex-col justify-end items-center h-full focus:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500"
              >
                {/* Indicator dot for current hour */}
                {isCurrent && (
                  <span className="absolute -top-2.5 w-1.5 h-1.5 rounded-full bg-emerald-400" />
                )}

                {/* Bar */}
                <div
                  style={{ height: `${heightPercent}%` }}
                  className={`w-full rounded-t transition-colors duration-150 ${barBg} ${
                    isSelected ? 'ring-2 ring-emerald-400/80' : ''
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
                  ? 'text-emerald-400 font-bold'
                  : item.hour % 3 === 0
                  ? 'text-zinc-400'
                  : 'text-zinc-600 hidden sm:block'
              }`}
            >
              {item.hour}
            </span>
          ))}
        </div>
      </div>

      {/* Selected Hour Inspection Card */}
      <div className="mt-5 p-4 rounded-lg bg-zinc-950 border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center font-mono font-semibold text-xs border ${
              selectedHour.isMorningTrap
                ? 'bg-rose-950/60 text-rose-300 border-rose-800/80'
                : selectedHour.isSolarWindow
                ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800/80'
                : 'bg-zinc-800 text-zinc-200 border-zinc-700'
            }`}
          >
            {selectedHour.timeLabel}
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-semibold text-zinc-100">
                {selectedHour.isMorningTrap
                  ? 'Ground thermal inversion trap'
                  : selectedHour.isSolarWindow
                  ? 'Solar clean-air convective window'
                  : selectedHour.phase === 'NOCTURNAL_COOLING'
                  ? 'Nocturnal shallow radiation layer'
                  : 'Atmospheric transitional phase'}
              </span>
              {selectedHour.hour === currentHour && (
                <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 font-mono">
                  Current
                </span>
              )}
            </div>

            <p className="text-xs text-zinc-400 mt-1">
              Boundary layer depth:{' '}
              <strong className="text-zinc-200 font-mono tabular-nums">{selectedHour.mixingHeightMeters} m</strong> | Inversion
              resistance: <strong className="text-zinc-200 font-mono tabular-nums">{selectedHour.inversionStrength}%</strong> | Stability
              class: <strong className="text-zinc-200 font-mono">{selectedHour.stabilityClass}</strong>
            </p>
          </div>
        </div>

        {/* Recommendation Pill */}
        <div className="shrink-0 flex items-center gap-2">
          <span className="text-xs text-zinc-400">Atmospheric status:</span>
          <span
            className={`px-2.5 py-1 rounded-md text-xs font-medium ${
              selectedHour.recommendedOutdoorAction === 'BEST_TIME'
                ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/60'
                : selectedHour.recommendedOutdoorAction === 'ACCEPTABLE'
                ? 'bg-zinc-800 text-zinc-300 border border-zinc-700'
                : selectedHour.recommendedOutdoorAction === 'LIMIT'
                ? 'bg-amber-950/60 text-amber-300 border border-amber-800/60'
                : 'bg-rose-950/60 text-rose-300 border border-rose-800/60'
            }`}
          >
            {selectedHour.recommendedOutdoorAction === 'BEST_TIME'
              ? 'Best diurnal dispersion (Ventilate home)'
              : selectedHour.recommendedOutdoorAction === 'ACCEPTABLE'
              ? 'Moderate'
              : selectedHour.recommendedOutdoorAction === 'LIMIT'
              ? 'Limit outdoor exposure'
              : 'Severe ground trap — keep shut'}
          </span>
        </div>
      </div>
    </div>
  );
};
