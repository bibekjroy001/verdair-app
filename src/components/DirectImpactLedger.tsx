import React, { useState } from 'react';
import { Award, Cigarette, Heart, Users } from 'lucide-react';
import { calculateBioDose } from '../utils/bioDosimetry';
import type {
  ActivityLevel,
  MaskType,
  VulnerabilityPersona,
  BioDosimetryResult,
} from '../utils/bioDosimetry';

interface DirectImpactLedgerProps {
  currentPm25: number;
}

export const DirectImpactLedger: React.FC<DirectImpactLedgerProps> = ({ currentPm25 }) => {
  const [duration, setDuration] = useState<number>(2);
  const [activity, setActivity] = useState<ActivityLevel>('COMMUTE');
  const [mask, setMask] = useState<MaskType>('N95');
  const [persona] = useState<VulnerabilityPersona>('HEALTHY_ADULT');

  const [communityReportsCount] = useState<number>(142);
  const [communityKgParticulateMitigated] = useState<number>(38.4);

  const dosimetry: BioDosimetryResult = calculateBioDose({
    pm25Concentration: currentPm25,
    durationHours: duration,
    activityLevel: activity,
    maskType: mask,
    persona,
  });

  return (
    <div className="backdrop-blur-xl bg-white/80 dark:bg-zinc-900/80 border border-black/[0.06] dark:border-white/[0.08] rounded-3xl p-5 sm:p-6 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-black/[0.05] dark:border-white/[0.06]">
        <div>
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-blue-500" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">
              Clinical Bio-Dosimetry & Impact Ledger
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            Quantify personal inhaled particulate mass and pulmonary burden avoided
          </p>
        </div>

        <span className="px-2.5 py-1 rounded-full text-[11px] font-mono bg-black/[0.04] dark:bg-white/[0.08] text-slate-600 dark:text-zinc-300 self-start sm:self-auto">
          Inhaled Mass Dosimetry Formula
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Exposure Controls */}
        <div className="lg:col-span-5 space-y-3.5 bg-black/[0.02] dark:bg-white/[0.03] p-4 rounded-2xl border border-black/[0.04] dark:border-white/[0.05]">
          <h4 className="text-xs font-semibold text-slate-800 dark:text-zinc-200">
            Exposure & Protection Parameters
          </h4>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-500 dark:text-zinc-400">Outdoor Duration:</span>
              <span className="font-mono tabular-nums text-slate-900 dark:text-white font-semibold">{duration} hrs</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="12"
              step="0.5"
              value={duration}
              onChange={(e) => setDuration(parseFloat(e.target.value))}
              className="w-full accent-blue-500 cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1 font-medium">Activity Level</label>
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              {(
                [
                  { id: 'REST', label: 'Rest (6 L/m)' },
                  { id: 'LIGHT', label: 'Walk (15 L/m)' },
                  { id: 'COMMUTE', label: 'Transit (25 L/m)' },
                  { id: 'EXERCISE', label: 'Jog (50 L/m)' },
                ] as const
              ).map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => setActivity(act.id)}
                  className={`p-2 text-left rounded-xl text-xs font-medium transition-all ${
                    activity === act.id
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'bg-black/[0.04] dark:bg-white/[0.06] text-slate-700 dark:text-zinc-300'
                  }`}
                >
                  {act.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1 font-medium">Mask Protection</label>
            <div className="grid grid-cols-3 gap-1.5 text-xs">
              {(
                [
                  { id: 'NONE', label: 'None' },
                  { id: 'CLOTH', label: 'Cloth' },
                  { id: 'SURGICAL', label: 'Surgical' },
                  { id: 'N95', label: 'N95 (95%)' },
                  { id: 'P100', label: 'P100' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMask(m.id)}
                  className={`py-1.5 px-2 text-center rounded-xl text-xs font-medium transition-all ${
                    mask === m.id
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'bg-black/[0.04] dark:bg-white/[0.06] text-slate-700 dark:text-zinc-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Dosimetry Results */}
        <div className="lg:col-span-7 flex flex-col justify-between space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.05] rounded-2xl">
              <span className="text-xs text-slate-500 dark:text-zinc-400 block mb-1">
                {mask === 'NONE' ? 'Toxins Inhaled' : 'Particulates Spared'}
              </span>
              <div className="flex items-baseline gap-1">
                <span
                  className={`text-3xl sm:text-4xl font-semibold font-mono tabular-nums ${
                    mask === 'NONE' ? 'text-rose-500' : 'text-emerald-500'
                  }`}
                >
                  {mask === 'NONE' ? dosimetry.inhaledMassMicrograms : dosimetry.massSparedMicrograms}
                </span>
                <span className="text-xs text-slate-400 font-mono">µg</span>
              </div>
              <span className="text-xs text-slate-400 mt-1 block">
                {mask === 'NONE' ? '0% filtration protection' : 'Shielded from deep bronchial entry'}
              </span>
            </div>

            <div className="p-4 bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.05] rounded-2xl">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-400 mb-1">
                <Cigarette className="w-3.5 h-3.5 text-amber-500" />
                <span>{mask === 'NONE' ? 'Cigarette Equivalent' : 'Cigs Spared'}</span>
              </div>
              <div className="flex items-baseline gap-1">
                <span
                  className={`text-3xl sm:text-4xl font-semibold font-mono tabular-nums ${
                    mask === 'NONE' ? 'text-rose-500' : 'text-amber-500'
                  }`}
                >
                  {mask === 'NONE' ? dosimetry.cigaretteEquivalents : dosimetry.cigarettesSpared}
                </span>
                <span className="text-xs text-slate-400 font-mono">cigs</span>
              </div>
              <span className="text-xs text-slate-400 mt-1 block">
                {mask === 'NONE' ? 'Toxic burden equivalent' : 'Protected by N95 filtration'}
              </span>
            </div>
          </div>

          <div className="p-4 bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.05] rounded-2xl space-y-2 text-xs">
            <div className="flex justify-between items-center pb-2 border-b border-black/[0.05] dark:border-white/[0.06]">
              <span className="text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5 text-rose-500" />
                Deep Alveolar Deposition:
              </span>
              <strong className="text-rose-500 font-mono tabular-nums text-sm font-semibold">
                {dosimetry.alveolarDepositionMicrograms} µg
              </strong>
            </div>

            <p className="text-xs text-slate-600 dark:text-zinc-300 pt-1 leading-relaxed">
              {dosimetry.respiratoryTractImpact}
            </p>
          </div>
        </div>
      </div>

      {/* Community Civic Dividend */}
      <div className="p-4 bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.05] rounded-2xl flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
              Collective Civic Protection Dividend
            </h4>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Impact from neighborhood waste burning enforcement and transit rescheduling
            </p>
          </div>
        </div>

        <div className="flex items-center gap-6 text-center">
          <div>
            <span className="text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white block">
              {communityReportsCount}
            </span>
            <span className="text-[11px] text-slate-400">Reports Verified</span>
          </div>

          <div className="h-6 w-px bg-black/[0.08] dark:bg-white/[0.08]" />

          <div>
            <span className="text-xl font-semibold font-mono tabular-nums text-emerald-500 block">
              {communityKgParticulateMitigated} kg
            </span>
            <span className="text-[11px] text-slate-400">Dust Mitigated</span>
          </div>
        </div>
      </div>
    </div>
  );
};
