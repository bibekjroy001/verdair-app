import React, { useState, useId } from 'react';
import { Box, CheckCircle2, DollarSign, Lightbulb, Sliders } from 'lucide-react';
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
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <Box className="w-5 h-5 text-cyan-400" />
              <h3 className="text-lg font-bold text-white tracking-tight">
                Indoor Shield Lab: Corsi-Rosenthal Box Designer
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Engineer hospital-grade CADR purification with high-surface low-impedance filter geometry
            </p>
          </div>

          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-cyan-950/80 border border-cyan-800 text-cyan-300">
            Open-Hardware Physics
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-5">
          {/* Controls Column */}
          <div className="lg:col-span-6 space-y-4">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-cyan-400" />
              Room & Filter Configuration
            </h4>

            {/* Room Dimensions */}
            <div className="p-3.5 bg-slate-950/70 border border-slate-800 rounded-xl space-y-3">
              <div className="flex justify-between items-center text-xs">
                <span className="font-medium text-slate-300">Room Volume:</span>
                <span className="font-mono text-cyan-400 font-bold">{metrics.roomVolumeM3} m³</span>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div>
                  <label htmlFor={lengthId} className="block text-slate-400 mb-1">Length: {roomLength}m</label>
                  <input
                    id={lengthId}
                    type="range"
                    min="2"
                    max="10"
                    step="0.5"
                    value={roomLength}
                    onChange={(e) => setRoomLength(parseFloat(e.target.value))}
                    className="w-full accent-cyan-500 cursor-pointer"
                  />
                </div>
                <div>
                  <label htmlFor={widthId} className="block text-slate-400 mb-1">Width: {roomWidth}m</label>
                  <input
                    id={widthId}
                    type="range"
                    min="2"
                    max="10"
                    step="0.5"
                    value={roomWidth}
                    onChange={(e) => setRoomWidth(parseFloat(e.target.value))}
                    className="w-full accent-cyan-500 cursor-pointer"
                  />
                </div>
                <div>
                  <label htmlFor={ceilingId} className="block text-slate-400 mb-1">Ceiling: {roomCeiling}m</label>
                  <input
                    id={ceilingId}
                    type="range"
                    min="2"
                    max="4"
                    step="0.1"
                    value={roomCeiling}
                    onChange={(e) => setRoomCeiling(parseFloat(e.target.value))}
                    className="w-full accent-cyan-500 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Filter Count & Grade */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-xl">
                <label className="block text-slate-400 font-medium mb-1.5">Filter Geometry</label>
                <div className="grid grid-cols-3 gap-1">
                  {[1, 4, 5].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setFilterCount(cnt as CrBoxConfig['filterCount'])}
                      className={`py-1.5 text-xs rounded-lg font-bold transition border ${
                        filterCount === cnt
                          ? 'bg-cyan-950 border-cyan-500 text-cyan-300'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {cnt === 1 ? '1 Filter' : cnt === 4 ? '4-Cube' : '5-Cube'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-xl">
                <label className="block text-slate-400 font-medium mb-1.5">Filter Grade</label>
                <select
                  value={filterRating}
                  onChange={(e) => setFilterRating(e.target.value as CrBoxConfig['filterRating'])}
                  className="w-full py-1.5 px-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-cyan-500"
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
              <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-xl">
                <label className="block text-slate-400 font-medium mb-1.5">Fan Operating Speed</label>
                <div className="grid grid-cols-3 gap-1">
                  {(['LOW', 'MEDIUM', 'HIGH'] as const).map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setFanSpeed(spd)}
                      className={`py-1 text-[11px] rounded font-bold transition border ${
                        fanSpeed === spd
                          ? 'bg-cyan-950 border-cyan-500 text-cyan-300'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {spd}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-xl">
                <label className="block text-slate-400 font-medium mb-1.5">Filter Pleat Depth</label>
                <div className="grid grid-cols-3 gap-1">
                  {([1, 2, 4] as const).map((thk) => (
                    <button
                      key={thk}
                      type="button"
                      onClick={() => setFilterThickness(thk)}
                      className={`py-1 text-[11px] rounded font-bold transition border ${
                        filterThickness === thk
                          ? 'bg-cyan-950 border-cyan-500 text-cyan-300'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {thk}&quot; Deep
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Computed Performance Dashboard */}
          <div className="lg:col-span-6 bg-slate-950/80 border border-slate-800/80 rounded-xl p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                  Purification Telemetry
                </span>
                <span
                  className={`text-xs px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider border ${
                    metrics.protectionTier === 'HOSPITAL_GRADE'
                      ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                      : metrics.protectionTier === 'EXCELLENT'
                      ? 'bg-cyan-950 text-cyan-300 border-cyan-700'
                      : 'bg-amber-950 text-amber-300 border-amber-700'
                  }`}
                >
                  {metrics.protectionTier.replace('_', ' ')}
                </span>
              </div>

              {/* Major KPI Ribbon */}
              <div className="grid grid-cols-2 gap-4 my-4">
                <div className="p-3 bg-slate-900/80 border border-slate-800 rounded-xl">
                  <span className="text-[11px] text-slate-400 block mb-0.5">Air Changes / Hour (ACH)</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-black font-mono text-cyan-400">
                      {metrics.airChangesPerHour}
                    </span>
                    <span className="text-xs text-slate-400">ACH</span>
                  </div>
                  <span className="text-[10px] text-slate-500 mt-1 block">
                    Target: &ge; 5 ACH for severe smog
                  </span>
                </div>

                <div className="p-3 bg-slate-900/80 border border-slate-800 rounded-xl">
                  <span className="text-[11px] text-slate-400 block mb-0.5">Clean Air Delivery (CADR)</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-black font-mono text-emerald-400">
                      {metrics.cadrCfm}
                    </span>
                    <span className="text-xs text-slate-400">CFM ({metrics.cadrM3PerHour} m³/h)</span>
                  </div>
                  <span className="text-[10px] text-slate-500 mt-1 block">
                    Equivalent to 2.5 commercial purifiers
                  </span>
                </div>
              </div>

              {/* Clearance Times */}
              <div className="p-3 bg-slate-900/60 border border-slate-800 rounded-xl space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Time to 90% Airborne Particle Reduction:</span>
                  <strong className="text-slate-100 font-mono">
                    {metrics.timeTo90PercentClearanceMinutes} minutes
                  </strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Time to 99% Clinical Cleared Air:</span>
                  <strong className="text-cyan-300 font-mono">
                    {metrics.timeTo99PercentClearanceMinutes} minutes
                  </strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Filter Replacement Lifespan:</span>
                  <strong className="text-slate-200 font-mono">
                    ~{metrics.filterChangeLifespanMonths} months
                  </strong>
                </div>
              </div>
            </div>

            {/* Financial Economics: DIY vs Commercial */}
            <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
              <div>
                <span className="text-slate-400 block text-[11px]">DIY Build Cost vs Commercial HEPA:</span>
                <span className="font-mono text-slate-200 font-bold">
                  ${metrics.estimatedCostUsd} DIY vs ${metrics.commercialHepaCostUsd} Commercial
                </span>
              </div>
              <div className="px-2.5 py-1 rounded-lg bg-emerald-950/80 border border-emerald-500/50 text-emerald-300 font-bold font-mono text-xs flex items-center gap-1">
                <DollarSign className="w-3.5 h-3.5" />
                <span>Save ${metrics.costSavingsUsd}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Frugal / Zero-Cost Indoor Air Hacks */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl">
        <div className="flex items-center gap-2 pb-4 border-b border-slate-800 mb-5">
          <Lightbulb className="w-5 h-5 text-amber-400" />
          <div>
            <h3 className="text-lg font-bold text-white tracking-tight">
              Frugal & Zero-Cost Atmospheric Shield Protocols
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Peer-reviewed fluid physics and containment techniques requiring zero expensive hardware
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {FRUGAL_INDOOR_HACKS.map((hack: FrugalAirHack, index: number) => (
            <div
              key={index}
              className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl flex flex-col justify-between hover:border-slate-700 transition"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <h4 className="text-sm font-bold text-white">{hack.title}</h4>
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-amber-950/80 text-amber-300 border border-amber-800 shrink-0">
                    {hack.cost}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-semibold mb-2">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{hack.efficacy}</span>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed mb-3">
                  {hack.instructions}
                </p>
              </div>

              <div className="p-2.5 rounded bg-slate-900/90 border border-slate-800 text-[11px] text-slate-400 italic">
                <strong className="text-slate-300 not-italic">Scientific Mechanism: </strong>
                {hack.scientificMechanism}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
