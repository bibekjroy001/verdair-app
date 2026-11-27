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
    badge: 'Developing lungs',
    icon: Baby,
    description: 'Immature airway branching, higher metabolic rate, breathes 2.8x more air volume per kg body weight.',
    vulnerabilityFactor: 'Extreme (Alveolar tissue vulnerable to fine particulate damage)',
    criticalMasking: 'No adult N95 respirators (suffocation risk). Sealed HEPA stroller enclosure only.',
  },
  {
    id: 'ASTHMATIC',
    title: 'Asthmatic / Reactive',
    badge: 'Bronchial reactivity',
    icon: HeartPulse,
    description: 'Cold smog and sub-micron particulates induce severe bronchoconstriction and epithelial irritation.',
    vulnerabilityFactor: 'Severe (Elevated acute asthma attack risk)',
    criticalMasking: 'Tight-fitting N95 with rescue inhaler kept warm in chest pocket.',
  },
  {
    id: 'COMMUTER',
    title: 'Daily Commuter',
    badge: 'Transit exposure',
    icon: Bike,
    description: 'Exposed to tailpipe ultra-fines, resuspended roadway tire dust, and traffic exhaust plumes.',
    vulnerabilityFactor: 'High (Elevated cardiovascular endothelial stress)',
    criticalMasking: 'Dual-strap NIOSH N95 + vehicle ventilation strictly on RECIRCULATION.',
  },
  {
    id: 'SENIOR',
    title: 'Senior Citizen (65+)',
    badge: 'Cardiovascular risk',
    icon: UserCheck,
    description: 'Reduced mucociliary clearance, arterial stiffness, heightened stroke & ischemia susceptibility.',
    vulnerabilityFactor: 'High (Systemic vascular inflammation)',
    criticalMasking: 'N95 / FFP2 respirator for any outdoor exposure.',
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

      default: // SENIOR or HEALTHY_ADULT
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
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 sm:p-6 shadow-sm">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-zinc-300" />
            <h3 className="text-base sm:text-lg font-bold text-zinc-100 tracking-tight">
              Persona-tailored diurnal exposure schedule
            </h3>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Hour-by-hour exposure schedule aligned with ground thermal traps and solar convective venting
          </p>
        </div>

        <button
          onClick={() => onAskAiForPlan(selectedPersona)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-100 hover:bg-white text-zinc-900 font-medium text-xs rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Generate action brief</span>
        </button>
      </div>

      {/* Persona Selection Tabs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 my-5">
        {PERSONAS.map((p) => {
          const Icon = p.icon;
          const isSelected = selectedPersona === p.id;
          return (
            <button
              key={p.id}
              onClick={() => handleSelectPersona(p.id)}
              className={`p-3.5 rounded-xl border text-left transition-colors flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                isSelected
                  ? 'bg-zinc-800 border-zinc-600 text-zinc-100 shadow-sm'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <Icon className={`w-5 h-5 ${isSelected ? 'text-emerald-400' : 'text-zinc-500'}`} />
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-400 font-mono">
                  {p.id === 'INFANT_TODDLER' ? '0-4 yrs' : p.id === 'ASTHMATIC' ? 'Airway' : p.id === 'COMMUTER' ? 'Road' : '65+ yrs'}
                </span>
              </div>
              <span className="text-xs font-semibold block text-zinc-100">{p.title}</span>
              <span className="text-[11px] text-zinc-400 truncate mt-0.5">{p.badge}</span>
            </button>
          );
        })}
      </div>

      {/* Selected Persona Summary Pill */}
      <div className="p-4 rounded-lg bg-zinc-950 border border-zinc-800 mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div>
          <span className="font-medium text-zinc-200">{activeInfo.description}</span>
          <div className="flex flex-wrap items-center gap-2 mt-1.5 text-zinc-400 text-xs">
            <span>Vulnerability: <strong className="text-rose-400">{activeInfo.vulnerabilityFactor}</strong></span>
            <span>•</span>
            <span>Masking protocol: <strong className="text-zinc-200">{activeInfo.criticalMasking}</strong></span>
          </div>
        </div>
      </div>

      {/* Hourly Schedule Timeline Cards */}
      <div className="space-y-3">
        {schedule.map((item, index) => {
          let badgeStyle = 'bg-zinc-800 text-zinc-300 border-zinc-700';
          let borderAccent = 'border-l-zinc-700';

          if (item.status === 'CRITICAL_AVOID') {
            badgeStyle = 'bg-rose-950/60 text-rose-300 border-rose-800/60';
            borderAccent = 'border-l-rose-500';
          } else if (item.status === 'OPTIMAL') {
            badgeStyle = 'bg-emerald-950/60 text-emerald-300 border-emerald-800/60';
            borderAccent = 'border-l-emerald-400';
          } else if (item.status === 'CAUTION') {
            badgeStyle = 'bg-amber-950/60 text-amber-300 border-amber-800/60';
            borderAccent = 'border-l-amber-400';
          }

          return (
            <div
              key={index}
              className={`p-4 bg-zinc-950 border border-zinc-800 rounded-lg border-l-2 ${borderAccent} flex flex-col sm:flex-row sm:items-start justify-between gap-3`}
            >
              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-zinc-500 mt-0.5 shrink-0" />
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="font-mono tabular-nums text-xs font-semibold text-zinc-200">{item.time}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-medium border ${badgeStyle}`}>
                      {item.status === 'CRITICAL_AVOID'
                        ? 'Avoid — thermal trap'
                        : item.status === 'OPTIMAL'
                        ? 'Optimal window'
                        : item.status === 'CAUTION'
                        ? 'Caution'
                        : 'Avoid'}
                    </span>
                  </div>
                  <h4 className="text-xs font-semibold text-zinc-100 mb-0.5">{item.action}</h4>
                  <p className="text-xs text-zinc-400 leading-relaxed">{item.details}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
