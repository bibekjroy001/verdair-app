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

  // Cumulative community counters (stored or initialized in state)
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
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-cyan-400" />
            <h3 className="text-lg font-bold text-white tracking-tight">
              Dual-Dividend Impact Ledger & Bio-Dosimetry
            </h3>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Quantify personal pulmonary toxins spared and collective civic air protection dividends
          </p>
        </div>

        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-950/80 border border-emerald-800 text-emerald-300">
          Clinical Inhaled Mass Formula
        </span>
      </div>

      {/* Interactive Personal Bio-Dosimetry Calculator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controls */}
        <div className="lg:col-span-5 space-y-3.5 bg-slate-950/70 p-4 rounded-xl border border-slate-800">
          <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
            Exposure & Protection Parameters
          </h4>

          {/* Duration Slider */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-400">Outdoor Exposure Duration:</span>
              <span className="font-mono text-cyan-400 font-bold">{duration} hours</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="12"
              step="0.5"
              value={duration}
              onChange={(e) => setDuration(parseFloat(e.target.value))}
              className="w-full accent-cyan-500 cursor-pointer"
            />
          </div>

          {/* Activity Level */}
          <div>
            <label className="block text-xs text-slate-400 mb-1">Breathing / Exertion Level</label>
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              {(
                [
                  { id: 'REST', label: 'Rest (6 L/min)' },
                  { id: 'LIGHT', label: 'Light Walk (15 L/min)' },
                  { id: 'COMMUTE', label: 'Commute (25 L/min)' },
                  { id: 'EXERCISE', label: 'Jog / Strenuous (50 L/min)' },
                ] as const
              ).map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => setActivity(act.id)}
                  className={`p-2 text-left rounded-lg text-[11px] font-medium border transition ${
                    activity === act.id
                      ? 'bg-cyan-950 border-cyan-500 text-cyan-300'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {act.label}
                </button>
              ))}
            </div>
          </div>

          {/* Mask Type */}
          <div>
            <label className="block text-xs text-slate-400 mb-1">Respiratory Shield Type</label>
            <div className="grid grid-cols-3 gap-1.5 text-xs">
              {(
                [
                  { id: 'NONE', label: 'No Mask (0%)' },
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
                  className={`py-1.5 px-2 text-center rounded-lg text-[11px] font-bold border transition ${
                    mask === m.id
                      ? 'bg-cyan-950 border-cyan-500 text-cyan-300'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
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
            <div className="p-4 bg-slate-950/80 border border-slate-800 rounded-xl relative overflow-hidden">
              <span className="text-xs text-slate-400 block mb-1">
                Toxins Spared from Lungs
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl sm:text-4xl font-black font-mono text-emerald-400">
                  {dosimetry.massSparedMicrograms}
                </span>
                <span className="text-xs text-slate-400 font-semibold">µg PM2.5</span>
              </div>
              <span className="text-[11px] text-emerald-300/90 mt-1 block">
                {dosimetry.unprotectedMassMicrograms > 0
                  ? `${Math.round(
                      (dosimetry.massSparedMicrograms / dosimetry.unprotectedMassMicrograms) * 100
                    )}% barrier filtration efficiency`
                  : 'Zero outdoor exposure'}
              </span>
            </div>

            {/* Cigarettes Avoided */}
            <div className="p-4 bg-slate-950/80 border border-slate-800 rounded-xl relative overflow-hidden">
              <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
                <Cigarette className="w-3.5 h-3.5 text-amber-400" />
                <span>Cigarette Equiv. Avoided</span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl sm:text-4xl font-black font-mono text-amber-400">
                  {dosimetry.cigarettesSpared}
                </span>
                <span className="text-xs text-slate-400 font-semibold">cigs spared</span>
              </div>
              <span className="text-[11px] text-slate-400 mt-1 block">
                vs inhaling {dosimetry.cigaretteEquivalents} cigs if unmasked
              </span>
            </div>
          </div>

          {/* Deep Alveolar Deposition & Clinical Impact */}
          <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2 text-xs">
            <div className="flex justify-between items-center pb-2 border-b border-slate-800">
              <span className="text-slate-400 flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5 text-rose-400" />
                Deep Alveolar Tissue Deposition:
              </span>
              <strong className="text-rose-300 font-mono text-sm">
                {dosimetry.alveolarDepositionMicrograms} µg
              </strong>
            </div>

            <div className="flex justify-between items-center text-slate-300 pt-1">
              <span>Cardio-Pulmonary Risk Rating:</span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                  dosimetry.riskRating === 'SAFE'
                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                    : dosimetry.riskRating === 'ELEVATED'
                    ? 'bg-yellow-950 text-yellow-300 border border-yellow-800'
                    : 'bg-rose-950 text-rose-300 border border-rose-800'
                }`}
              >
                {dosimetry.riskRating}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 italic pt-1">
              {dosimetry.respiratoryTractImpact}
            </p>
          </div>
        </div>
      </div>

      {/* Community Civic Dividend Counter */}
      <div className="p-4 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border border-slate-800 rounded-xl flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-950/80 border border-cyan-800 flex items-center justify-center text-cyan-400 shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
              Community Civic Air Defense Dividend
            </h4>
            <p className="text-xs text-slate-400 mt-0.5">
              Collective impact from proactive citizen reporting, burning enforcement, and transit rescheduling
            </p>
          </div>
        </div>

        <div className="flex items-center gap-6 text-center">
          <div>
            <span className="text-lg font-bold font-mono text-cyan-300 block">
              {communityReportsCount}
            </span>
            <span className="text-[10px] text-slate-400 uppercase">Incidents Reported</span>
          </div>

          <div className="h-7 w-px bg-slate-800" />

          <div>
            <span className="text-lg font-bold font-mono text-emerald-300 block">
              {communityKgParticulateMitigated} kg
            </span>
            <span className="text-[10px] text-slate-400 uppercase">Particulates Prevented</span>
          </div>
        </div>
      </div>
    </div>
  );
};
