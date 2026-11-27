import React, { useState, useId } from 'react';
import { Box, CheckCircle2, Lightbulb, Sliders } from 'lucide-react';
import {
  calculateCrBoxPerformance,
  FRUGAL_INDOOR_HACKS,
} from '../utils/crBoxMath';
import type { CrBoxConfig, FrugalAirHack } from '../utils/crBoxMath';

export const IndoorShieldLab: React.FC = () => {
  const [roomLength, setRoomLength] = useState<number>(5);
  const [roomWidth, setRoomWidth] = useState<number>(4);
  const [roomCeiling, setRoomCeiling] = useState<number>(2.5);
  const [fanSpeed, setFanSpeed] = useState<CrBoxConfig['fanSpeed']>('HIGH');
  const [filterCount, setFilterCount] = useState<CrBoxConfig['filterCount']>(4);
  const [filterRating, setFilterRating] = useState<CrBoxConfig['filterRating']>('MERV_13');
  const [filterThickness, setFilterThickness] = useState<CrBoxConfig['filterThicknessInches']>(2);

  const lengthId = useId();
  const widthId = useId();
  const ceilingId = useId();

  const metrics = calculateCrBoxPerformance({
    fanType: 'BOX_FAN_20IN',
    fanSpeed,
    filterCount,
    filterRating,
    filterThicknessInches: filterThickness,
    roomLengthMeters: roomLength,
    roomWidthMeters: roomWidth,
    roomCeilingMeters: roomCeiling,
  });

  return (
    <div className="space-y-6">
      {/* DIY Corsi-Rosenthal Box Designer */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-800">
          <div>
            <div className="flex items-center gap-2">
              <Box className="w-5 h-5 text-zinc-300" />
              <h3 className="text-base sm:text-lg font-bold text-zinc-100 tracking-tight">
                Indoor shield lab: Corsi-Rosenthal box designer
              </h3>
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              Hospital-grade CADR purification with high-surface low-impedance filter geometry
            </p>
          </div>

          <span className="px-2.5 py-1 rounded-md text-xs font-mono bg-zinc-800 border border-zinc-700 text-zinc-300">
            Open-hardware physics
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-5">
          {/* Controls Column */}
          <div className="lg:col-span-6 space-y-4">
            <h4 className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-zinc-400" />
              Room and filter parameters
            </h4>

            {/* Room Dimensions */}
            <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-lg space-y-3">
              <div className="flex justify-between items-center text-xs">
                <span className="text-zinc-400">Room volume:</span>
                <span className="font-mono tabular-nums text-zinc-100 font-semibold">{metrics.roomVolumeM3} m³</span>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div>
                  <label htmlFor={lengthId} className="block text-zinc-400 mb-1">Length: {roomLength} m</label>
                  <input
                    id={lengthId}
                    type="range"
                    min="2"
                    max="10"
                    step="0.5"
                    value={roomLength}
                    onChange={(e) => setRoomLength(parseFloat(e.target.value))}
                    className="w-full accent-emerald-500 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                  />
                </div>
                <div>
                  <label htmlFor={widthId} className="block text-zinc-400 mb-1">Width: {roomWidth} m</label>
                  <input
                    id={widthId}
                    type="range"
                    min="2"
                    max="10"
                    step="0.5"
                    value={roomWidth}
                    onChange={(e) => setRoomWidth(parseFloat(e.target.value))}
                    className="w-full accent-emerald-500 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                  />
                </div>
                <div>
                  <label htmlFor={ceilingId} className="block text-zinc-400 mb-1">Ceiling: {roomCeiling} m</label>
                  <input
                    id={ceilingId}
                    type="range"
                    min="2"
                    max="4"
                    step="0.1"
                    value={roomCeiling}
                    onChange={(e) => setRoomCeiling(parseFloat(e.target.value))}
                    className="w-full accent-emerald-500 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                  />
                </div>
              </div>
            </div>

            {/* Filter Count & Grade */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 bg-zinc-950 border border-zinc-800 rounded-lg">
                <label className="block text-zinc-400 mb-1.5 font-medium">Filter geometry</label>
                <div className="grid grid-cols-3 gap-1">
                  {[1, 4, 5].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setFilterCount(cnt as CrBoxConfig['filterCount'])}
                      className={`py-1.5 text-xs rounded-md font-medium transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                        filterCount === cnt
                          ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {cnt === 1 ? '1 Filter' : cnt === 4 ? '4-Cube' : '5-Cube'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3.5 bg-zinc-950 border border-zinc-800 rounded-lg">
                <label className="block text-zinc-400 mb-1.5 font-medium">Filter grade</label>
                <select
                  value={filterRating}
                  onChange={(e) => setFilterRating(e.target.value as CrBoxConfig['filterRating'])}
                  className="w-full py-1.5 px-2 bg-zinc-900 border border-zinc-800 rounded-md text-xs text-zinc-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  <option value="MERV_11">MERV 11 (65% PM2.5)</option>
                  <option value="MERV_13">MERV 13 (85% PM2.5 - Recommended)</option>
                  <option value="MERV_14">MERV 14 (92% PM2.5)</option>
                  <option value="HEPA_H13">HEPA H13 (99.9% High Imp.)</option>
                </select>
              </div>
            </div>

            {/* Fan Speed & Pleat Thickness */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 bg-zinc-950 border border-zinc-800 rounded-lg">
                <label className="block text-zinc-400 mb-1.5 font-medium">Fan operating speed</label>
                <div className="grid grid-cols-3 gap-1">
                  {(['LOW', 'MEDIUM', 'HIGH'] as const).map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setFanSpeed(spd)}
                      className={`py-1 text-xs rounded-md font-medium transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                        fanSpeed === spd
                          ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {spd === 'LOW' ? 'Low' : spd === 'MEDIUM' ? 'Med' : 'High'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3.5 bg-zinc-950 border border-zinc-800 rounded-lg">
                <label className="block text-zinc-400 mb-1.5 font-medium">Filter pleat depth</label>
                <div className="grid grid-cols-3 gap-1">
                  {([1, 2, 4] as const).map((thk) => (
                    <button
                      key={thk}
                      type="button"
                      onClick={() => setFilterThickness(thk)}
                      className={`py-1 text-xs rounded-md font-medium transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                        filterThickness === thk
                          ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {thk}&quot; deep
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Computed Performance Dashboard */}
          <div className="lg:col-span-6 bg-zinc-950 border border-zinc-800 rounded-lg p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
                <span className="text-xs font-semibold text-zinc-300">
                  Purification telemetry
                </span>
                <span
                  className={`text-xs px-2.5 py-0.5 rounded-md font-medium border ${
                    metrics.protectionTier === 'HOSPITAL_GRADE'
                      ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800/80'
                      : metrics.protectionTier === 'EXCELLENT'
                      ? 'bg-zinc-800 text-zinc-200 border-zinc-700'
                      : 'bg-amber-950/60 text-amber-300 border-amber-800/80'
                  }`}
                >
                  {metrics.protectionTier === 'HOSPITAL_GRADE'
                    ? 'Hospital grade'
                    : metrics.protectionTier === 'EXCELLENT'
                    ? 'Excellent'
                    : 'Moderate'}
                </span>
              </div>

              {/* Major KPI Ribbon */}
              <div className="grid grid-cols-2 gap-4 my-4">
                <div className="p-3.5 bg-zinc-900 border border-zinc-800 rounded-lg">
                  <span className="text-xs text-zinc-400 block mb-0.5">Air changes per hour (ACH)</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-semibold font-mono tabular-nums text-zinc-100">
                      {metrics.airChangesPerHour}
                    </span>
                    <span className="text-xs text-zinc-400 font-mono">ACH</span>
                  </div>
                  <span className="text-[11px] text-zinc-500 mt-1 block">
                    Target: &ge; 5 ACH for severe smog
                  </span>
                </div>

                <div className="p-3.5 bg-zinc-900 border border-zinc-800 rounded-lg">
                  <span className="text-xs text-zinc-400 block mb-0.5">Clean air delivery rate (CADR)</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-semibold font-mono tabular-nums text-emerald-400">
                      {metrics.cadrCfm}
                    </span>
                    <span className="text-xs text-zinc-400 font-mono">CFM ({metrics.cadrM3PerHour} m³/h)</span>
                  </div>
                  <span className="text-[11px] text-zinc-500 mt-1 block">
                    Equivalent to 2.5 commercial units
                  </span>
                </div>
              </div>

              {/* Clearance Times */}
              <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-lg space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-zinc-400">Time to 90% particle reduction:</span>
                  <strong className="text-zinc-100 font-mono tabular-nums">
                    {metrics.timeTo90PercentClearanceMinutes} minutes
                  </strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-zinc-400">Time to 99% particle reduction:</span>
                  <strong className="text-zinc-100 font-mono tabular-nums">
                    {metrics.timeTo99PercentClearanceMinutes} minutes
                  </strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-zinc-400">Filter replacement lifespan:</span>
                  <strong className="text-zinc-300 font-mono tabular-nums">
                    ~{metrics.filterChangeLifespanMonths} months
                  </strong>
                </div>
              </div>
            </div>

            {/* Financial Economics: DIY vs Commercial */}
            <div className="mt-4 pt-3 border-t border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div>
                <span className="text-zinc-400 block text-[11px]">DIY build cost versus commercial HEPA:</span>
                <span className="font-mono tabular-nums text-zinc-200 font-medium">
                  ₹{metrics.estimatedCostInr.toLocaleString()} ($ {metrics.estimatedCostUsd}) DIY vs ₹{metrics.commercialHepaCostInr.toLocaleString()} ($ {metrics.commercialHepaCostUsd}) commercial
                </span>
              </div>
              <div className="px-2.5 py-1 rounded-md bg-emerald-950/60 border border-emerald-800/80 text-emerald-300 font-mono text-xs flex items-center gap-1 font-medium w-fit">
                <span>Save ₹{metrics.costSavingsInr.toLocaleString()} (${metrics.costSavingsUsd})</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Frugal / Zero-Cost Indoor Air Hacks */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-2.5 pb-4 border-b border-zinc-800 mb-5">
          <Lightbulb className="w-5 h-5 text-amber-400" />
          <div>
            <h3 className="text-base sm:text-lg font-bold text-zinc-100 tracking-tight">
              Low-cost and zero-cost indoor air protocols
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Containment and ventilation physics requiring minimal or zero specialized hardware
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {FRUGAL_INDOOR_HACKS.map((hack: FrugalAirHack, index: number) => (
            <div
              key={index}
              className="p-4 bg-zinc-950 border border-zinc-800 rounded-lg flex flex-col justify-between hover:border-zinc-700 transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <h4 className="text-sm font-semibold text-zinc-100">{hack.title}</h4>
                  <span className="text-xs px-2 py-0.5 rounded-md font-mono bg-zinc-900 text-zinc-300 border border-zinc-800 shrink-0">
                    {hack.cost}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-medium mb-2">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{hack.efficacy}</span>
                </div>

                <p className="text-xs text-zinc-300 leading-relaxed mb-3">
                  {hack.instructions}
                </p>
              </div>

              <div className="p-2.5 rounded bg-zinc-900 border border-zinc-800 text-xs text-zinc-400">
                <span className="text-zinc-300 font-medium">Mechanism: </span>
                {hack.scientificMechanism}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
