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
      {/* Corsi-Rosenthal Box Designer */}
      <div className="backdrop-blur-xl bg-white/80 dark:bg-zinc-900/80 border border-black/[0.06] dark:border-white/[0.08] rounded-3xl p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-black/[0.05] dark:border-white/[0.06]">
          <div>
            <div className="flex items-center gap-2">
              <Box className="w-4 h-4 text-blue-500" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">
                Indoor Shield Lab · Corsi-Rosenthal Designer
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              High-surface CADR physics with low static pressure filter geometry
            </p>
          </div>

          <span className="px-2.5 py-1 rounded-full text-[11px] font-mono bg-black/[0.04] dark:bg-white/[0.08] text-slate-600 dark:text-zinc-300 self-start sm:self-auto">
            Open-Hardware Physics
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-5">
          {/* Controls Column */}
          <div className="lg:col-span-6 space-y-4">
            <h4 className="text-xs font-semibold text-slate-800 dark:text-zinc-200 flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-blue-500" />
              Room & Filter Parameters
            </h4>

            {/* Room Dimensions */}
            <div className="p-4 bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.05] rounded-2xl space-y-3">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-500 dark:text-zinc-400">Room Volume:</span>
                <span className="font-mono tabular-nums text-slate-900 dark:text-white font-semibold">
                  {metrics.roomVolumeM3} m³
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div>
                  <label htmlFor={lengthId} className="block text-slate-500 dark:text-zinc-400 mb-1">
                    L: {roomLength}m
                  </label>
                  <input
                    id={lengthId}
                    type="range"
                    min="2"
                    max="10"
                    step="0.5"
                    value={roomLength}
                    onChange={(e) => setRoomLength(parseFloat(e.target.value))}
                    className="w-full accent-blue-500 cursor-pointer"
                  />
                </div>
                <div>
                  <label htmlFor={widthId} className="block text-slate-500 dark:text-zinc-400 mb-1">
                    W: {roomWidth}m
                  </label>
                  <input
                    id={widthId}
                    type="range"
                    min="2"
                    max="10"
                    step="0.5"
                    value={roomWidth}
                    onChange={(e) => setRoomWidth(parseFloat(e.target.value))}
                    className="w-full accent-blue-500 cursor-pointer"
                  />
                </div>
                <div>
                  <label htmlFor={ceilingId} className="block text-slate-500 dark:text-zinc-400 mb-1">
                    H: {roomCeiling}m
                  </label>
                  <input
                    id={ceilingId}
                    type="range"
                    min="2"
                    max="4"
                    step="0.1"
                    value={roomCeiling}
                    onChange={(e) => setRoomCeiling(parseFloat(e.target.value))}
                    className="w-full accent-blue-500 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Filter Count & Grade */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.05] rounded-2xl">
                <label className="block text-slate-500 dark:text-zinc-400 mb-1.5 font-medium">Filter Count</label>
                <div className="grid grid-cols-3 gap-1">
                  {[1, 4, 5].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setFilterCount(cnt as CrBoxConfig['filterCount'])}
                      className={`py-1 text-xs rounded-lg font-medium transition-all ${
                        filterCount === cnt
                          ? 'bg-blue-600 text-white shadow-2xs'
                          : 'bg-black/[0.04] dark:bg-white/[0.06] text-slate-700 dark:text-zinc-300'
                      }`}
                    >
                      {cnt === 1 ? '1-Side' : cnt === 4 ? '4-Cube' : '5-Cube'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.05] rounded-2xl">
                <label className="block text-slate-500 dark:text-zinc-400 mb-1.5 font-medium">Filter Rating</label>
                <select
                  value={filterRating}
                  onChange={(e) => setFilterRating(e.target.value as CrBoxConfig['filterRating'])}
                  className="w-full py-1 px-2 bg-black/[0.04] dark:bg-white/[0.06] border border-transparent rounded-lg text-xs text-slate-800 dark:text-zinc-200 focus:outline-none"
                >
                  <option value="MERV_11">MERV 11 (65% PM2.5)</option>
                  <option value="MERV_13">MERV 13 (85% PM2.5)</option>
                  <option value="MERV_14">MERV 14 (92% PM2.5)</option>
                  <option value="HEPA_H13">HEPA H13 (99.9%)</option>
                </select>
              </div>
            </div>

            {/* Fan Speed & Pleat Depth */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.05] rounded-2xl">
                <label className="block text-slate-500 dark:text-zinc-400 mb-1.5 font-medium">Fan Speed</label>
                <div className="grid grid-cols-3 gap-1">
                  {(['LOW', 'MEDIUM', 'HIGH'] as const).map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setFanSpeed(spd)}
                      className={`py-1 text-xs rounded-lg font-medium transition-all ${
                        fanSpeed === spd
                          ? 'bg-blue-600 text-white shadow-2xs'
                          : 'bg-black/[0.04] dark:bg-white/[0.06] text-slate-700 dark:text-zinc-300'
                      }`}
                    >
                      {spd === 'LOW' ? 'Low' : spd === 'MEDIUM' ? 'Med' : 'High'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.05] rounded-2xl">
                <label className="block text-slate-500 dark:text-zinc-400 mb-1.5 font-medium">Pleat Depth</label>
                <div className="grid grid-cols-3 gap-1">
                  {([1, 2, 4] as const).map((thk) => (
                    <button
                      key={thk}
                      type="button"
                      onClick={() => setFilterThickness(thk)}
                      className={`py-1 text-xs rounded-lg font-medium transition-all ${
                        filterThickness === thk
                          ? 'bg-blue-600 text-white shadow-2xs'
                          : 'bg-black/[0.04] dark:bg-white/[0.06] text-slate-700 dark:text-zinc-300'
                      }`}
                    >
                      {thk}&quot;
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Computed Performance Dashboard */}
          <div className="lg:col-span-6 backdrop-blur-xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.05] rounded-2xl p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-black/[0.05] dark:border-white/[0.06]">
                <span className="text-xs font-semibold text-slate-800 dark:text-zinc-200">
                  Purification Performance
                </span>
                <span
                  className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                    metrics.protectionTier === 'HOSPITAL_GRADE'
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20'
                      : 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20'
                  }`}
                >
                  {metrics.protectionTier === 'HOSPITAL_GRADE' ? 'Hospital Grade' : 'Excellent Protection'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 my-4">
                <div className="p-3.5 bg-white dark:bg-zinc-800/80 rounded-2xl border border-black/[0.04] dark:border-white/[0.05]">
                  <span className="text-xs text-slate-500 dark:text-zinc-400 block mb-0.5">Air Changes/Hour</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                      {metrics.airChangesPerHour}
                    </span>
                    <span className="text-xs text-slate-400 font-mono">ACH</span>
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1 block">Target: &ge; 5 ACH</span>
                </div>

                <div className="p-3.5 bg-white dark:bg-zinc-800/80 rounded-2xl border border-black/[0.04] dark:border-white/[0.05]">
                  <span className="text-xs text-slate-500 dark:text-zinc-400 block mb-0.5">Clean Air Delivery</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-semibold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      {metrics.cadrCfm}
                    </span>
                    <span className="text-xs text-slate-400 font-mono">CFM</span>
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1 block">{metrics.cadrM3PerHour} m³/h</span>
                </div>
              </div>

              <div className="p-3 bg-white dark:bg-zinc-800/80 rounded-2xl border border-black/[0.04] dark:border-white/[0.05] space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 dark:text-zinc-400">90% Particle Reduction:</span>
                  <strong className="text-slate-900 dark:text-white font-mono tabular-nums">
                    {metrics.timeTo90PercentClearanceMinutes} mins
                  </strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 dark:text-zinc-400">99% Particle Reduction:</span>
                  <strong className="text-slate-900 dark:text-white font-mono tabular-nums">
                    {metrics.timeTo99PercentClearanceMinutes} mins
                  </strong>
                </div>
              </div>
            </div>

            {/* Financial Savings */}
            <div className="mt-4 pt-3 border-t border-black/[0.05] dark:border-white/[0.06] flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-zinc-400">
                DIY ₹{metrics.estimatedCostInr.toLocaleString()} vs Commercial ₹{metrics.commercialHepaCostInr.toLocaleString()}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-medium">
                Save ₹{metrics.costSavingsInr.toLocaleString()}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Frugal Air Protocols */}
      <div className="backdrop-blur-xl bg-white/80 dark:bg-zinc-900/80 border border-black/[0.06] dark:border-white/[0.08] rounded-3xl p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-2 pb-4 border-b border-black/[0.05] dark:border-white/[0.06] mb-4">
          <Lightbulb className="w-4 h-4 text-amber-500" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">
            Zero-Cost Indoor Air Defense Protocols
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {FRUGAL_INDOOR_HACKS.map((hack: FrugalAirHack, index: number) => (
            <div
              key={index}
              className="p-4 bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.05] rounded-2xl flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-white">{hack.title}</h4>
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-mono bg-black/[0.04] dark:bg-white/[0.08] text-slate-600 dark:text-zinc-300">
                    {hack.cost}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium mb-2">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{hack.efficacy}</span>
                </div>

                <p className="text-xs text-slate-600 dark:text-zinc-300 leading-relaxed mb-3">
                  {hack.instructions}
                </p>
              </div>

              <div className="p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed">
                <strong className="text-slate-700 dark:text-zinc-300">Mechanism: </strong>
                {hack.scientificMechanism}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
