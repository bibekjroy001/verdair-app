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

  // Cumulative community counters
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
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 sm:p-6 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-zinc-300" />
            <h3 className="text-base sm:text-lg font-bold text-zinc-100 tracking-tight">
              Dual-dividend impact ledger & bio-dosimetry
            </h3>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Quantify personal pulmonary exposure prevented and collective civic air protection dividends
          </p>
        </div>

        <span className="px-2.5 py-1 rounded-md text-xs font-mono bg-zinc-800 border border-zinc-700 text-zinc-300">
          Inhaled mass dosimetry formula
        </span>
      </div>

      {/* Interactive Personal Bio-Dosimetry Calculator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controls */}
        <div className="lg:col-span-5 space-y-3.5 bg-zinc-950 p-4 rounded-lg border border-zinc-800">
          <h4 className="text-xs font-semibold text-zinc-300">
            Exposure & protection parameters
          </h4>

          {/* Duration Slider */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-zinc-400">Outdoor exposure duration:</span>
              <span className="font-mono tabular-nums text-zinc-100 font-semibold">{duration} hours</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="12"
              step="0.5"
              value={duration}
              onChange={(e) => setDuration(parseFloat(e.target.value))}
              className="w-full accent-emerald-500 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            />
          </div>

          {/* Activity Level */}
          <div>
            <label className="block text-xs text-zinc-400 mb-1 font-medium">Breathing / exertion level</label>
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              {(
                [
                  { id: 'REST', label: 'Rest (6 L/min)' },
                  { id: 'LIGHT', label: 'Light walk (15 L/min)' },
                  { id: 'COMMUTE', label: 'Commute (25 L/min)' },
                  { id: 'EXERCISE', label: 'Jog / Strenuous (50 L/min)' },
                ] as const
              ).map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => setActivity(act.id)}
                  className={`p-2 text-left rounded-md text-xs font-medium border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                    activity === act.id
                      ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {act.label}
                </button>
              ))}
            </div>
          </div>

          {/* Mask Type */}
          <div>
            <label className="block text-xs text-zinc-400 mb-1 font-medium">Respiratory shield type</label>
            <div className="grid grid-cols-3 gap-1.5 text-xs">
              {(
                [
                  { id: 'NONE', label: 'No mask (0%)' },
                  { id: 'CLOTH', label: 'Cloth (25%)' },
                  { id: 'SURGICAL', label: 'Surgical (55%)' },
                  { id: 'N95', label: 'N95 / FFP2 (95%)' },
                  { id: 'P100', label: 'P100 (99.9%)' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMask(m.id)}
                  className={`py-1.5 px-2 text-center rounded-md text-xs font-medium border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                    mask === m.id
                      ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Real-Time Bio-Dose Result Cards */}
        <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {/* PM2.5 Spared */}
            <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-lg">
              <span className="text-xs text-zinc-400 block mb-1">
                {mask === 'NONE' ? 'Toxins inhaled (Unprotected)' : 'Toxins spared from lungs'}
              </span>
              <div className="flex items-baseline gap-1.5">
                <span
                  className={`text-3xl sm:text-4xl font-semibold font-mono tabular-nums ${
                    mask === 'NONE' ? 'text-rose-400' : 'text-emerald-400'
                  }`}
                >
                  {mask === 'NONE' ? dosimetry.inhaledMassMicrograms : dosimetry.massSparedMicrograms}
                </span>
                <span className="text-xs text-zinc-400 font-mono">µg PM2.5</span>
              </div>
              <span className="text-xs text-zinc-400 mt-1 block">
                {mask === 'NONE'
                  ? '0% mask protection — wear an N95 to block 95%'
                  : `${Math.round(
                      (dosimetry.massSparedMicrograms / (dosimetry.unprotectedMassMicrograms || 1)) * 100
                    )}% barrier filtration efficiency`}
              </span>
            </div>

            {/* Cigarettes Avoided */}
            <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-lg">
              <div className="flex items-center gap-1.5 text-xs text-zinc-400 mb-1">
                <Cigarette className="w-3.5 h-3.5 text-amber-400" />
                <span>{mask === 'NONE' ? 'Toxic cigarette equivalent' : 'Cigarette equiv. avoided'}</span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span
                  className={`text-3xl sm:text-4xl font-semibold font-mono tabular-nums ${
                    mask === 'NONE' ? 'text-rose-400' : 'text-amber-400'
                  }`}
                >
                  {mask === 'NONE' ? dosimetry.cigaretteEquivalents : dosimetry.cigarettesSpared}
                </span>
                <span className="text-xs text-zinc-400 font-mono">
                  {mask === 'NONE' ? 'cigs inhaled' : 'cigs spared'}
                </span>
              </div>
              <span className="text-xs text-zinc-400 mt-1 block">
                {mask === 'NONE'
                  ? `Equivalent to smoking ${dosimetry.cigaretteEquivalents} cigarettes today`
                  : `vs inhaling ${dosimetry.unprotectedCigaretteEquivalents} cigs if unmasked`}
              </span>
            </div>
          </div>

          {/* Deep Alveolar Deposition & Clinical Impact */}
          <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-lg space-y-2 text-xs">
            <div className="flex justify-between items-center pb-2 border-b border-zinc-800">
              <span className="text-zinc-400 flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5 text-rose-400" />
                Deep alveolar tissue deposition:
              </span>
              <strong className="text-rose-300 font-mono tabular-nums text-sm font-semibold">
                {dosimetry.alveolarDepositionMicrograms} µg
              </strong>
            </div>

            <div className="flex justify-between items-center text-zinc-300 pt-1">
              <span>Cardiopulmonary risk rating:</span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-medium border ${
                  dosimetry.riskRating === 'SAFE'
                    ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800/60'
                    : dosimetry.riskRating === 'ELEVATED'
                    ? 'bg-amber-950/60 text-amber-300 border-amber-800/60'
                    : 'bg-rose-950/60 text-rose-300 border-rose-800/60'
                }`}
              >
                {dosimetry.riskRating}
              </span>
            </div>
            <p className="text-xs text-zinc-400 pt-1">
              {dosimetry.respiratoryTractImpact}
            </p>
          </div>
        </div>
      </div>

      {/* Community Civic Dividend Counter */}
      <div className="p-5 bg-zinc-950 border border-zinc-800 rounded-lg flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-300 shrink-0">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-semibold text-zinc-100">
              Community civic air protection dividend
            </h4>
            <p className="text-xs text-zinc-400 mt-0.5">
              Collective impact from proactive citizen reporting, burning enforcement, and transit rescheduling
            </p>
          </div>
        </div>

        <div className="flex items-center gap-6 text-center">
          <div>
            <span className="text-xl font-semibold font-mono tabular-nums text-zinc-100 block">
              {communityReportsCount}
            </span>
            <span className="text-[11px] text-zinc-400">Incidents reported</span>
          </div>

          <div className="h-7 w-px bg-zinc-800" />

          <div>
            <span className="text-xl font-semibold font-mono tabular-nums text-emerald-400 block">
              {communityKgParticulateMitigated} kg
            </span>
            <span className="text-[11px] text-zinc-400">Particulates prevented</span>
          </div>
        </div>
      </div>
    </div>
  );
};
