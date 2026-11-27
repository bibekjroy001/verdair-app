import React, { useState } from 'react';
import { Baby, HeartPulse, Bike, UserCheck, Shield, Clock, Sparkles } from 'lucide-react';
import type { VulnerabilityPersona } from '../utils/bioDosimetry';
import type { ComprehensiveAqiResult } from '../utils/cpcbAqi';
import type { InversionAnalysis } from '../utils/inversionEngine';

interface FamilySchedulerProps {
  aqiData?: ComprehensiveAqiResult;
  inversion?: InversionAnalysis;
  onAskAiForPlan: (persona: VulnerabilityPersona) => void;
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
    badge: 'Developing Respiratory System',
    icon: Baby,
    description: 'Immature airway branching, higher metabolic rate, breathes 2.8x more air volume per kg body weight.',
    vulnerabilityFactor: 'Extreme (Alveolar formation vulnerable to permanent damage)',
    criticalMasking: 'No adult N95s (suffocation risk). Sealed HEPA stroller enclosure only.',
  },
  {
    id: 'ASTHMATIC',
    title: 'Asthmatic / Reactive',
    badge: 'High Bronchial Reactivity',
    icon: HeartPulse,
    description: 'Cold smog and sub-micron particulates induce severe bronchoconstriction and epithelial irritation.',
    vulnerabilityFactor: 'Severe (Elevated acute asthma attack risk)',
    criticalMasking: 'Tight-fitting N95 with warm inhaler kept in chest pocket.',
  },
  {
    id: 'COMMUTER',
    title: 'Daily Commuter',
    badge: 'High Transit Exposure',
    icon: Bike,
    description: 'Exposed to tailpipe ultra-fines, resuspended roadway tire dust, and traffic exhaust plumes.',
    vulnerabilityFactor: 'High (Elevated cardiovascular endothelial stress)',
    criticalMasking: 'Dual-strap NIOSH N95 + vehicle AC strictly on RECIRCULATION.',
  },
  {
    id: 'SENIOR',
    title: 'Senior Citizen (65+)',
    badge: 'Cardio-Vascular Fragility',
    icon: UserCheck,
    description: 'Reduced mucociliary clearance, arterial stiffness, heightened stroke & ischemia susceptibility.',
    vulnerabilityFactor: 'High (Systemic vascular inflammation)',
    criticalMasking: 'N95 / FFP2 respirator for any outdoor exposure.',
  },
];

export const FamilyScheduler: React.FC<FamilySchedulerProps> = ({
  onAskAiForPlan,
}) => {
  const [selectedPersona, setSelectedPersona] = useState<VulnerabilityPersona>('INFANT_TODDLER');
  const activeInfo = PERSONAS.find((p) => p.id === selectedPersona) || PERSONAS[0];

  const getPersonaSchedule = (persona: VulnerabilityPersona) => {
    switch (persona) {
      case 'INFANT_TODDLER':
        return [
          {
            time: '06:00 - 10:30 AM',
            status: 'CRITICAL_AVOID',
            action: 'Complete Indoor Quarantine',
            details: 'Ground thermal trap locks toxic surface layer. Keep nursery windows latched, air purifier on continuous medium.',
          },
          {
            time: '10:30 - 12:45 PM',
            status: 'CAUTION',
            action: 'Quiet Indoor Play',
            details: 'Atmospheric boundary layer begins solar ascent. Maintain sealed indoor environment; run kitchen exhaust before cooking lunch.',
          },
          {
            time: '12:45 - 15:15 PM',
            status: 'OPTIMAL',
            action: 'Solar Convective Window (Safe Errand Window)',
            details: 'Peak convective mixing dilutes surface toxins by ~400%. If pediatric clinic visits or travel is required, schedule strictly now.',
          },
          {
            time: '15:15 - 18:00 PM',
            status: 'CAUTION',
            action: 'Return Indoors & Pre-Seal Sanctuary',
            details: 'Sun angle declines; boundary layer depth begins evening contraction. Wet mop nursery floors with damp microfiber cloth.',
          },
          {
            time: '18:00 - Night',
            status: 'AVOID',
            action: 'Bedtime Air Sanctuary',
            details: 'Corsi-Rosenthal DIY air box or HEPA unit positioned 1.5m away from crib. Draft stop placed under bedroom door.',
          },
        ];

      case 'ASTHMATIC':
        return [
          {
            time: '06:00 - 10:30 AM',
            status: 'CRITICAL_AVOID',
            action: 'Zero Outdoor Cardio / Morning Jog Cancelled',
            details: 'High humidity + ground thermal trap = toxic acid aerosol accumulation. High risk of morning bronchospasm.',
          },
          {
            time: '08:30 - 10:30 AM',
            status: 'AVOID',
            action: 'Transit with N95 + Warm Rescue Inhaler',
            details: 'If commuting is mandatory, wear tight N95. Keep Salbutamol warm next to body heat (cold inhaler canister reduces drug delivery).',
          },
          {
            time: '12:45 - 15:15 PM',
            status: 'OPTIMAL',
            action: 'Solar Convective Window (Safest Movement)',
            details: 'Deepest boundary layer of the day (>1,200m). Ideal time for doctor visits, grocery runs, or moving between buildings.',
          },
          {
            time: '17:30 - 21:00 PM',
            status: 'AVOID',
            action: 'Evening Traffic Trap Containment',
            details: 'Vehicle exhaust descends under cooling evening atmosphere. Keep windows sealed, pre-ignite kitchen exhaust when preparing dinner.',
          },
          {
            time: '21:00 - Night',
            status: 'CAUTION',
            action: 'Airway Protective Sleep',
            details: 'Saline nasal rinse before sleep to clear trapped particulates from nasal turbinates. Purifier on low continuous.',
          },
        ];

      case 'COMMUTER':
        return [
          {
            time: '07:30 - 09:30 AM',
            status: 'CRITICAL_AVOID',
            action: 'Morning Rush Hour Inversion Hazard',
            details: 'Dense tailpipe emissions trapped beneath cold ground pool. If riding two-wheeler or walking, N95 mask is non-negotiable. In cars: Air Recirculation ON.',
          },
          {
            time: '12:45 - 15:15 PM',
            status: 'OPTIMAL',
            action: 'Solar Convective Window (Rescheduled Commute)',
            details: 'Best time for inter-office travel, client meetings, or field visits. Solar mixing provides maximum atmospheric dilution.',
          },
          {
            time: '17:30 - 20:30 PM',
            status: 'AVOID',
            action: 'Evening Commute Defense',
            details: 'Evening inversion begins capturing diesel and particulate exhaust. Avoid walking next to arterial road curbs (tailpipe breathing zone).',
          },
          {
            time: '20:30 - Night',
            status: 'OPTIMAL',
            action: 'Personal Decontamination',
            details: 'Remove outer commute clothing immediately upon entering home. Wash face and eyes with fresh water; activate indoor air filter.',
          },
        ];

      default: // SENIOR or HEALTHY_ADULT
        return [
          {
            time: '06:00 - 10:30 AM',
            status: 'CRITICAL_AVOID',
            action: 'Morning Garden Walk Cancelled',
            details: 'Cold stagnant morning air triggers pulmonary vasoconstriction and arterial spike. Stay indoors in warm, filtered air.',
          },
          {
            time: '12:45 - 15:15 PM',
            status: 'OPTIMAL',
            action: 'Solar Convective Sunlight & Movement',
            details: 'Warmest solar convective window. If outdoor movement or sun exposure is needed, this is the scientifically safest period.',
          },
          {
            time: '16:00 - 19:00 PM',
            status: 'CAUTION',
            action: 'Indoor Relaxation & Hydration',
            details: 'Close drafty balcony doors. Stay well-hydrated to support mucosal clearance of any inhaled dust.',
          },
          {
            time: '19:00 - Night',
            status: 'OPTIMAL',
            action: 'Nighttime Respiratory Shield',
            details: 'Run bedroom air purifier continuously. Avoid burning incense, coils, or candles indoors.',
          },
        ];
    }
  };

  const schedule = getPersonaSchedule(selectedPersona);

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-cyan-400" />
            <h3 className="text-lg font-bold text-white tracking-tight">
              Persona-Tailored Diurnal Smog Routine
            </h3>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Hour-by-hour exposure schedule engineered to avoid ground thermal traps and utilize solar convective venting
          </p>
        </div>

        <button
          onClick={() => onAskAiForPlan(selectedPersona)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-400 hover:to-teal-400 text-slate-950 font-bold text-xs rounded-lg transition shadow-md shadow-cyan-500/20"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Generate AI Action Brief</span>
        </button>
      </div>

      {/* Persona Selection Tabs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 my-5">
        {PERSONAS.map((p) => {
          const Icon = p.icon;
          const isSelected = selectedPersona === p.id;
          return (
            <button
              key={p.id}
              onClick={() => setSelectedPersona(p.id)}
              className={`p-3 rounded-xl border text-left transition flex flex-col justify-between ${
                isSelected
                  ? 'bg-cyan-950/60 border-cyan-500/80 text-white shadow-md shadow-cyan-500/10'
                  : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-900'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <Icon className={`w-5 h-5 ${isSelected ? 'text-cyan-400' : 'text-slate-500'}`} />
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800/80 text-slate-300 font-mono">
                  {p.id === 'INFANT_TODDLER' ? '0-4 yrs' : p.id === 'ASTHMATIC' ? 'Airway' : p.id === 'COMMUTER' ? 'Road' : '65+ yrs'}
                </span>
              </div>
              <span className="text-xs font-bold block text-slate-100">{p.title}</span>
              <span className="text-[10px] text-slate-400 truncate mt-0.5">{p.badge}</span>
            </button>
          );
        })}
      </div>

      {/* Selected Persona Summary Pill */}
      <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800/80 mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div>
          <span className="font-semibold text-slate-200">{activeInfo.description}</span>
          <div className="flex items-center gap-2 mt-1 text-slate-400 text-[11px]">
            <span>Vulnerability: <strong className="text-rose-400">{activeInfo.vulnerabilityFactor}</strong></span>
            <span>•</span>
            <span>Masking Protocol: <strong className="text-cyan-300">{activeInfo.criticalMasking}</strong></span>
          </div>
        </div>
      </div>

      {/* Hourly Schedule Timeline Cards */}
      <div className="space-y-3">
        {schedule.map((item, index) => {
          let badgeStyle = 'bg-slate-800 text-slate-300 border-slate-700';
          let borderAccent = 'border-l-slate-600';

          if (item.status === 'CRITICAL_AVOID') {
            badgeStyle = 'bg-rose-950/80 text-rose-300 border-rose-700/60';
            borderAccent = 'border-l-rose-500';
          } else if (item.status === 'OPTIMAL') {
            badgeStyle = 'bg-emerald-950/80 text-emerald-300 border-emerald-700/60';
            borderAccent = 'border-l-emerald-400';
          } else if (item.status === 'CAUTION') {
            badgeStyle = 'bg-amber-950/80 text-amber-300 border-amber-700/60';
            borderAccent = 'border-l-amber-400';
          }

          return (
            <div
              key={index}
              className={`p-3.5 bg-slate-950/60 border border-slate-800 rounded-xl border-l-4 ${borderAccent} flex flex-col sm:flex-row sm:items-start justify-between gap-3`}
            >
              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="font-mono text-xs font-bold text-slate-200">{item.time}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${badgeStyle}`}>
                      {item.status.replace('_', ' ')}
                    </span>
                  </div>
                  <h4 className="text-xs font-bold text-white mb-0.5">{item.action}</h4>
                  <p className="text-xs text-slate-400 leading-relaxed">{item.details}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
