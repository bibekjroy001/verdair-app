/**
 * Clinical Bio-Dosimetry Engine
 * Calculates inhaled particulate mass based on Minute Ventilation (V_E),
 * duration, ambient PM2.5, respiratory tract deposition, and mask efficiency.
 *
 * Equation:
 * BioDose (ug) = V_E (m3/h) * hours * PM2.5 (ug/m3) * (1 - mask_efficiency)
 */

export type ActivityLevel = 'REST' | 'LIGHT' | 'COMMUTE' | 'EXERCISE';
export type MaskType = 'NONE' | 'CLOTH' | 'SURGICAL' | 'N95' | 'P100';
export type VulnerabilityPersona = 'HEALTHY_ADULT' | 'INFANT_TODDLER' | 'ASTHMATIC' | 'COMMUTER' | 'SENIOR';

export interface BioDosimetryParams {
  pm25Concentration: number; // in ug/m3
  durationHours: number; // in hours
  activityLevel: ActivityLevel;
  maskType: MaskType;
  persona: VulnerabilityPersona;
}

export interface BioDosimetryResult {
  inhaledMassMicrograms: number; // actual ug PM2.5 inhaled
  unprotectedMassMicrograms: number; // ug PM2.5 if no mask was worn
  massSparedMicrograms: number; // ug PM2.5 prevented from entering respiratory tract
  alveolarDepositionMicrograms: number; // deep lung fraction (~60%)
  cigaretteEquivalents: number; // standard Berkeley Earth toxicological equivalent
  unprotectedCigaretteEquivalents: number; // cigarettes if no mask worn
  cigarettesSpared: number;
  respiratoryTractImpact: string;
  riskRating: 'SAFE' | 'ELEVATED' | 'HAZARDOUS' | 'TOXIC';
}

// Minute Ventilation Rates in m3/hour
export const MINUTE_VENTILATION_M3_PER_HR: Record<ActivityLevel, number> = {
  REST: 0.36, // ~6 L/min
  LIGHT: 0.90, // ~15 L/min
  COMMUTE: 1.50, // ~25 L/min
  EXERCISE: 3.00, // ~50 L/min
};

// Mask particle filtration efficiencies (sub-2.5 micron)
export const MASK_EFFICIENCIES: Record<MaskType, number> = {
  NONE: 0.0,
  CLOTH: 0.25, // 25% efficiency
  SURGICAL: 0.55, // 55% efficiency
  N95: 0.95, // 95% efficiency
  P100: 0.999, // 99.9% efficiency
};

// Persona pulmonary multipliers (alveolar sensitivity / baseline respiratory surface area)
export const PERSONA_MULTIPLIERS: Record<VulnerabilityPersona, { vModifier: number; sensitivityFactor: number }> = {
  HEALTHY_ADULT: { vModifier: 1.0, sensitivityFactor: 1.0 },
  INFANT_TODDLER: { vModifier: 0.45, sensitivityFactor: 2.8 }, // Lower tidal volume, but 2.8x higher breathing rate per kg body mass
  ASTHMATIC: { vModifier: 1.15, sensitivityFactor: 2.2 }, // Higher bronchoconstriction reaction
  COMMUTER: { vModifier: 1.1, sensitivityFactor: 1.5 }, // Roadway particle elevation
  SENIOR: { vModifier: 0.95, sensitivityFactor: 1.9 }, // Reduced mucociliary clearance
};

/**
 * Calculates personal inhaled bio-dose and clinical exposure metrics.
 */
export function calculateBioDose(params: BioDosimetryParams): BioDosimetryResult {
  const { pm25Concentration, durationHours, activityLevel, maskType, persona } = params;

  const validPm25 = Math.max(0, pm25Concentration);
  const validDuration = Math.max(0, durationHours);

  const baseVE = MINUTE_VENTILATION_M3_PER_HR[activityLevel] || 0.9;
  const personaConfig = PERSONA_MULTIPLIERS[persona] || PERSONA_MULTIPLIERS.HEALTHY_ADULT;
  const effectiveVE = baseVE * personaConfig.vModifier;

  const maskEfficiency = MASK_EFFICIENCIES[maskType] || 0.0;

  // Unprotected inhaled dose = V_E * t * C
  const unprotectedMass = effectiveVE * validDuration * validPm25;

  // Protected inhaled mass = Unprotected * (1 - maskEff)
  const inhaledMass = unprotectedMass * (1 - maskEfficiency);

  // Micrograms spared by mask
  const massSpared = unprotectedMass - inhaledMass;

  // Deep alveolar penetration fraction (sub-2.5um particles penetrate into gas-exchange alveolar tissue at ~62%)
  const alveolarDeposition = inhaledMass * 0.62;

  // Berkeley Earth rule-of-thumb: 22 ug/m3 24h outdoor air inhaled (~15m3 air) ≈ 330 ug inhaled mass = 1 cigarette
  const CIGARETTE_UG_FACTOR = 330;
  const cigaretteEquivalents = Number((inhaledMass / CIGARETTE_UG_FACTOR).toFixed(2));
  const unprotectedCigaretteEquivalents = Number((unprotectedMass / CIGARETTE_UG_FACTOR).toFixed(2));
  const cigarettesSpared = Number((massSpared / CIGARETTE_UG_FACTOR).toFixed(2));

  let riskRating: BioDosimetryResult['riskRating'] = 'SAFE';
  let respiratoryTractImpact = 'Minimal bronchial inflammation.';

  if (inhaledMass >= 600) {
    riskRating = 'TOXIC';
    respiratoryTractImpact = 'Severe alveolar inflammation, endothelial dysfunction, increased acute cardiovascular thrombosis risk.';
  } else if (inhaledMass >= 250) {
    riskRating = 'HAZARDOUS';
    respiratoryTractImpact = 'High oxidative stress, bronchial constriction, reduced pulmonary diffusion capacity.';
  } else if (inhaledMass >= 80) {
    riskRating = 'ELEVATED';
    respiratoryTractImpact = 'Moderate airway irritation, heightened hyper-reactivity for asthmatics.';
  }

  return {
    inhaledMassMicrograms: Number(inhaledMass.toFixed(1)),
    unprotectedMassMicrograms: Number(unprotectedMass.toFixed(1)),
    massSparedMicrograms: Number(massSpared.toFixed(1)),
    alveolarDepositionMicrograms: Number(alveolarDeposition.toFixed(1)),
    cigaretteEquivalents,
    unprotectedCigaretteEquivalents,
    cigarettesSpared,
    respiratoryTractImpact,
    riskRating,
  };
}
