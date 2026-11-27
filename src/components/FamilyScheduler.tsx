import React, { useState } from 'react';
import { Baby, HeartPulse, Bike, UserCheck, Shield, Clock, Sparkles } from 'lucide-react';
import type { VulnerabilityPersona } from '../utils/bioDosimetry';
import type { ComprehensiveAqiResult } from '../utils/cpcbAqi';
import type { InversionAnalysis } from '../utils/inversionEngine';

interface FamilySchedulerProps {
  aqiData?: ComprehensiveAqiResult;
  inversion?: InversionAnalysis;
  onAskAiForPlan: (persona: VulnerabilityPersona) => void;
  selectedPersona?: VulnerabilityPersona;
  onSelectPersona?: (persona: VulnerabilityPersona) => void;
}

interface PersonaInfo {
  id: VulnerabilityPersona;
  title: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
  vulnerabilityFactor: string;
  criticalMasking: string;
}

const PERSONAS: PersonaInfo[] = [
  {
    id: 'INFANT_TODDLER',
    title: 'Infant / Toddler',
    badge: '0–4 years',
    icon: Baby,
    description: 'Immature airway branching, higher respiration rate per kg body weight.',
    vulnerabilityFactor: 'Extreme (Vulnerable to alveolar damage)',
    criticalMasking: 'No adult N95 respirators. Sealed HEPA stroller enclosure only.',
  },
  {
    id: 'ASTHMATIC',
    title: 'Asthmatic',
    badge: 'Bronchial',
    icon: HeartPulse,
    description: 'Cold winter inversion triggers rapid bronchospasm and epithelial irritation.',
    vulnerabilityFactor: 'Severe (Elevated asthma flare risk)',
    criticalMasking: 'Tight-fitting N95 with rescue inhaler kept warm in chest pocket.',
  },
  {
    id: 'COMMUTER',
    title: 'Commuter',
    badge: 'Transit',
    icon: Bike,
    description: 'Exposed to roadway tailpipe ultra-fines and resuspension.',
    vulnerabilityFactor: 'High (Cardiovascular stress)',
    criticalMasking: 'Dual-strap N95; vehicle ventilation on recirculation.',
  },
  {
    id: 'SENIOR',
    title: 'Senior (65+)',
    badge: 'Cardiovascular',
    icon: UserCheck,
    description: 'Reduced mucosal clearance, arterial stiffness, heightened ischemia risk.',
    vulnerabilityFactor: 'High (Systemic vascular inflammation)',
    criticalMasking: 'N95 / FFP2 respirator for outdoor exposure.',
  },
];

export const FamilyScheduler: React.FC<FamilySchedulerProps> = ({
  onAskAiForPlan,
  selectedPersona: externalPersona,
  onSelectPersona,
}) => {
  const [internalPersona, setInternalPersona] = useState<VulnerabilityPersona>('INFANT_TODDLER');
  const selectedPersona = externalPersona || internalPersona;

  const handleSelectPersona = (p: VulnerabilityPersona) => {
    setInternalPersona(p);
    if (onSelectPersona) onSelectPersona(p);
  };

  const activeInfo = PERSONAS.find((p) => p.id === selectedPersona) || PERSONAS[0];

  const getPersonaSchedule = (persona: VulnerabilityPersona) => {
    switch (persona) {
      case 'INFANT_TODDLER':
        return [
          {
            time: '06:00 - 10:30',
            status: 'CRITICAL_AVOID',
            action: 'Complete indoor containment',
            details: 'Ground thermal trap locks toxic surface layer. Keep nursery windows latched, air purifier on continuous medium.',
          },
          {
            time: '10:30 - 12:45',
            status: 'CAUTION',
            action: 'Quiet indoor activity',
            details: 'Atmospheric boundary layer begins solar ascent. Maintain sealed indoor environment; run kitchen exhaust before cooking lunch.',
          },
          {
            time: '12:45 - 15:15',
            status: 'OPTIMAL',
            action: 'Solar convective window (safe errand window)',
            details: 'Peak convective mixing dilutes surface toxins by ~400%. If pediatric clinic visits or travel is required, schedule strictly now.',
          },
          {
            time: '15:15 - 18:00',
            status: 'CAUTION',
            action: 'Return indoors & pre-seal room',
            details: 'Sun angle declines; boundary layer depth begins evening contraction. Wet mop nursery floors with damp microfiber cloth.',
          },
          {
            time: '18:00 - Night',
            status: 'AVOID',
            action: 'Bedtime air sanctuary',
            details: 'Corsi-Rosenthal DIY air box or HEPA unit positioned 1.5m away from crib. Draft stop placed under bedroom door.',
          },
        ];

      case 'ASTHMATIC':
        return [
          {
            time: '06:00 - 10:30',
            status: 'CRITICAL_AVOID',
            action: 'Cancel outdoor cardio',
            details: 'High humidity + ground thermal trap = toxic acid aerosol accumulation. High risk of morning bronchospasm.',
          },
          {
            time: '08:30 - 10:30',
            status: 'AVOID',
            action: 'Transit with N95 + warm rescue inhaler',
            details: 'If commuting is mandatory, wear tight N95. Keep Salbutamol warm next to body heat (cold inhaler canister reduces drug delivery).',
          },
          {
            time: '12:45 - 15:15',
            status: 'OPTIMAL',
            action: 'Solar convective window (safest movement)',
            details: 'Deepest boundary layer of the day (>1,200m). Ideal time for doctor visits, grocery runs, or moving between buildings.',
          },
          {
            time: '17:30 - 21:00',
            status: 'AVOID',
            action: 'Evening traffic trap containment',
            details: 'Vehicle exhaust descends under cooling evening atmosphere. Keep windows sealed, pre-ignite kitchen exhaust when preparing dinner.',
          },
          {
            time: '21:00 - Night',
            status: 'CAUTION',
            action: 'Airway protective sleep',
            details: 'Saline nasal rinse before sleep to clear trapped particulates from nasal turbinates. Purifier on low continuous.',
          },
        ];

      case 'COMMUTER':
        return [
          {
            time: '07:30 - 09:30',
            status: 'CRITICAL_AVOID',
            action: 'Morning rush hour inversion hazard',
            details: 'Dense tailpipe emissions trapped beneath cold ground pool. If riding two-wheeler or walking, N95 mask is non-negotiable. In cars: Air Recirculation ON.',
          },
          {
            time: '12:45 - 15:15',
            status: 'OPTIMAL',
            action: 'Solar convective window (rescheduled commute)',
            details: 'Best time for inter-office travel, client meetings, or field visits. Solar mixing provides maximum atmospheric dilution.',
          },
          {
            time: '17:30 - 20:30',
            status: 'AVOID',
            action: 'Evening commute defense',
            details: 'Evening inversion begins capturing diesel and particulate exhaust. Avoid walking next to arterial road curbs (tailpipe breathing zone).',
          },
          {
            time: '20:30 - Night',
            status: 'OPTIMAL',
            action: 'Personal decontamination',
            details: 'Remove outer commute clothing immediately upon entering home. Wash face and eyes with fresh water; activate indoor air filter.',
          },
        ];

      default:
        return [
          {
            time: '06:00 - 10:30',
            status: 'CRITICAL_AVOID',
            action: 'Cancel morning outdoor walk',
            details: 'Cold stagnant morning air triggers pulmonary vasoconstriction and arterial spike. Stay indoors in warm, filtered air.',
          },
          {
            time: '12:45 - 15:15',
            status: 'OPTIMAL',
            action: 'Solar convective sunlight & movement',
            details: 'Warmest solar convective window. If outdoor movement or sun exposure is needed, this is the scientifically safest period.',
          },
          {
            time: '16:00 - 19:00',
            status: 'CAUTION',
            action: 'Indoor relaxation & hydration',
            details: 'Close drafty balcony doors. Stay well-hydrated to support mucosal clearance of any inhaled dust.',
          },
          {
            time: '19:00 - Night',
            status: 'OPTIMAL',
            action: 'Nighttime respiratory shield',
            details: 'Run bedroom air purifier continuously. Avoid burning incense, coils, or candles indoors.',
          },
        ];
    }
  };

  const schedule = getPersonaSchedule(selectedPersona);

  return (
    <div className="backdrop-blur-xl bg-white/80 dark:bg-zinc-900/80 border border-black/[0.06] dark:border-white/[0.08] rounded-3xl p-5 sm:p-6 shadow-sm">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-black/[0.05] dark:border-white/[0.06]">
        <div>
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-blue-500" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">
              Personalized Diurnal Routine
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            Synchronized with ground thermal traps and convective solar dilution
          </p>
        </div>

        <button
          type="button"
          onClick={() => onAskAiForPlan(selectedPersona)}
          className="flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-medium text-xs rounded-full transition-colors self-start sm:self-auto shadow-xs cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Ask Co-Pilot</span>
        </button>
      </div>

      {/* Native Apple Segmented Persona Control */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 my-5">
        {PERSONAS.map((p) => {
          const Icon = p.icon;
          const isSelected = selectedPersona === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => handleSelectPersona(p.id)}
              className={`p-3 rounded-2xl border text-left transition-all flex flex-col justify-between cursor-pointer ${
                isSelected
                  ? 'bg-blue-500/10 border-blue-500/30 text-blue-900 dark:text-blue-100 shadow-xs'
                  : 'bg-black/[0.02] dark:bg-white/[0.03] border-black/[0.04] dark:border-white/[0.05] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <Icon className={`w-4 h-4 ${isSelected ? 'text-blue-500' : 'text-slate-400 dark:text-zinc-500'}`} />
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.08] text-slate-500 dark:text-zinc-400 font-mono">
                  {p.badge}
                </span>
              </div>
              <span className="text-xs font-semibold block text-slate-900 dark:text-white">{p.title}</span>
            </button>
          );
        })}
      </div>

      {/* Selected Persona Summary Pill */}
      <div className="p-4 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.05] mb-5 text-xs">
        <span className="font-medium text-slate-800 dark:text-zinc-200">{activeInfo.description}</span>
        <div className="flex flex-wrap items-center gap-2 mt-1.5 text-slate-500 dark:text-zinc-400 text-xs">
          <span>Vulnerability: <strong className="text-rose-500">{activeInfo.vulnerabilityFactor}</strong></span>
          <span>·</span>
          <span>Masking: <strong className="text-slate-800 dark:text-zinc-200">{activeInfo.criticalMasking}</strong></span>
        </div>
      </div>

      {/* Hourly Schedule Timeline Cards */}
      <div className="space-y-2.5">
        {schedule.map((item, index) => {
          let badgeStyle = 'bg-black/[0.04] text-slate-600 dark:bg-white/[0.06] dark:text-zinc-300';
          let borderAccent = 'border-l-slate-400';

          if (item.status === 'CRITICAL_AVOID') {
            badgeStyle = 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20';
            borderAccent = 'border-l-rose-500';
          } else if (item.status === 'OPTIMAL') {
            badgeStyle = 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20';
            borderAccent = 'border-l-emerald-500';
          } else if (item.status === 'CAUTION') {
            badgeStyle = 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20';
            borderAccent = 'border-l-amber-500';
          }

          return (
            <div
              key={index}
              className={`p-3.5 bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.05] rounded-2xl border-l-3 ${borderAccent} flex items-start gap-3`}
            >
              <Clock className="w-4 h-4 text-slate-400 dark:text-zinc-500 mt-0.5 shrink-0" />
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-white">
                    {item.time}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${badgeStyle}`}>
                    {item.status === 'CRITICAL_AVOID'
                      ? 'Thermal Trap Avoid'
                      : item.status === 'OPTIMAL'
                      ? 'Optimal Window'
                      : item.status === 'CAUTION'
                      ? 'Caution'
                      : 'Avoid'}
                  </span>
                </div>
                <h4 className="text-xs font-semibold text-slate-900 dark:text-white mb-0.5">{item.action}</h4>
                <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">{item.details}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
