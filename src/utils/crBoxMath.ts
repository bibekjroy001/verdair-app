/**
 * Corsi-Rosenthal Box & Indoor Shield Physics Engine
 * Calculates Clean Air Delivery Rate (CADR), Air Changes per Hour (ACH),
 * multi-filter static pressure drop, room clearance time, and DIY bill of materials.
 */

export interface CrBoxConfig {
  fanType: 'BOX_FAN_20IN' | 'PC_FAN_ARRAY' | 'PEDESTAL_SHROUD';
  fanSpeed: 'LOW' | 'MEDIUM' | 'HIGH';
  filterCount: 1 | 2 | 4 | 5; // Comparetto cube = 4 or 5
  filterRating: 'MERV_11' | 'MERV_13' | 'MERV_14' | 'HEPA_H13';
  filterThicknessInches: 1 | 2 | 4; // thicker filters have lower pressure drop
  roomLengthMeters: number;
  roomWidthMeters: number;
  roomCeilingMeters: number;
}

export interface CrBoxMetrics {
  cadrCfm: number;
  cadrM3PerHour: number;
  roomVolumeM3: number;
  airChangesPerHour: number;
  timeTo90PercentClearanceMinutes: number;
  timeTo99PercentClearanceMinutes: number;
  protectionTier: 'INSUFFICIENT' | 'MODERATE' | 'EXCELLENT' | 'HOSPITAL_GRADE';
  estimatedPowerWatts: number;
  estimatedCostUsd: number;
  commercialHepaCostUsd: number;
  costSavingsUsd: number;
  estimatedCostInr: number;
  commercialHepaCostInr: number;
  costSavingsInr: number;
  filterChangeLifespanMonths: number;
}

// Single-pass PM2.5 removal efficiency by filter grade
export const FILTER_EFFICIENCIES: Record<CrBoxConfig['filterRating'], number> = {
  MERV_11: 0.65,
  MERV_13: 0.85,
  MERV_14: 0.92,
  HEPA_H13: 0.9995,
};

// Fan open-air flow ratings (CFM) based on UC Davis / EPA Corsi-Rosenthal chamber testing
const BASE_FAN_CFM: Record<CrBoxConfig['fanType'], Record<CrBoxConfig['fanSpeed'], number>> = {
  BOX_FAN_20IN: { LOW: 350, MEDIUM: 520, HIGH: 720 },
  PC_FAN_ARRAY: { LOW: 180, MEDIUM: 320, HIGH: 480 },
  PEDESTAL_SHROUD: { LOW: 280, MEDIUM: 420, HIGH: 600 },
};

/**
 * Multi-filter surface area multiplier:
 * When adding 4-5 filters in a cube or prism, the face velocity drops by ~4x,
 * dramatically lowering static pressure resistance across the fan blades.
 */
function getSystemImpedanceFactor(
  filterCount: number,
  thickness: number,
  filterRating: CrBoxConfig['filterRating']
): number {
  const baseResistance = filterRating === 'HEPA_H13' ? 0.35 : filterRating === 'MERV_14' ? 0.6 : 0.75;
  // Multi-filter bonus: 4 filters gives ~3.2x face area, increasing flow throughput
  const areaBonus = Math.min(1.4, 0.7 + filterCount * 0.15);
  // Thicker 2-inch or 4-inch pleats lower static drop
  const thicknessBonus = thickness === 4 ? 1.25 : thickness === 2 ? 1.12 : 1.0;

  return Math.min(0.85, baseResistance * areaBonus * thicknessBonus);
}

/**
 * Computes Corsi-Rosenthal Box performance and indoor air exchange kinetics.
 */
export function calculateCrBoxPerformance(config: CrBoxConfig): CrBoxMetrics {
  const {
    fanType,
    fanSpeed,
    filterCount,
    filterRating,
    filterThicknessInches,
    roomLengthMeters,
    roomWidthMeters,
    roomCeilingMeters,
  } = config;

  const roomVolumeM3 = Math.max(1, roomLengthMeters * roomWidthMeters * roomCeilingMeters);
  const openAirCfm = BASE_FAN_CFM[fanType][fanSpeed];
  const impedance = getSystemImpedanceFactor(filterCount, filterThicknessInches, filterRating);
  const actualAirflowCfm = openAirCfm * impedance;

  const efficiency = FILTER_EFFICIENCIES[filterRating];
  const cadrCfm = Math.round(actualAirflowCfm * efficiency);
  const cadrM3PerHour = Math.round(cadrCfm * 1.69901); // 1 CFM = 1.69901 m3/h

  const airChangesPerHour = Number((cadrM3PerHour / roomVolumeM3).toFixed(1));

  // Particle decay kinetics: ln(10)/ACH for 90%, ln(100)/ACH for 99%
  const achSafe = Math.max(0.1, airChangesPerHour);
  const timeTo90Min = Math.round((Math.log(10) / achSafe) * 60);
  const timeTo99Min = Math.round((Math.log(100) / achSafe) * 60);

  let protectionTier: CrBoxMetrics['protectionTier'] = 'INSUFFICIENT';
  if (airChangesPerHour >= 6.0) {
    protectionTier = 'HOSPITAL_GRADE'; // Cleanroom / Clinical containment
  } else if (airChangesPerHour >= 4.0) {
    protectionTier = 'EXCELLENT'; // High wildfire / Smog defense
  } else if (airChangesPerHour >= 2.0) {
    protectionTier = 'MODERATE';
  }

  // Cost estimates (USD & INR)
  const fanCost = fanType === 'BOX_FAN_20IN' ? 25 : fanType === 'PC_FAN_ARRAY' ? 45 : 35;
  const filterCost = (filterThicknessInches === 4 ? 22 : 14) * filterCount;
  const diyCost = fanCost + filterCost + 8; // duct tape + cardboard shroud
  const commercialCost = Math.round(cadrCfm * 0.95); // commercial HEPAs cost ~$0.95-1.25 per CFM CADR
  const savings = Math.max(0, commercialCost - diyCost);

  const USD_TO_INR = 84;
  const estimatedCostInr = Math.round(diyCost * USD_TO_INR);
  const commercialHepaCostInr = Math.round(commercialCost * USD_TO_INR);
  const costSavingsInr = Math.max(0, commercialHepaCostInr - estimatedCostInr);

  const powerWatts =
    fanType === 'BOX_FAN_20IN'
      ? fanSpeed === 'HIGH'
        ? 75
        : fanSpeed === 'MEDIUM'
        ? 55
        : 40
      : fanType === 'PC_FAN_ARRAY'
      ? 18
      : 50;

  // Filter lifespan: 4-filter cubes last longer due to lower face velocity (typically 5-6 months vs 2-3 months for single)
  const lifespanMonths = filterCount >= 4 ? 6 : 3;

  return {
    cadrCfm,
    cadrM3PerHour,
    roomVolumeM3: Math.round(roomVolumeM3 * 10) / 10,
    airChangesPerHour,
    timeTo90PercentClearanceMinutes: timeTo90Min,
    timeTo99PercentClearanceMinutes: timeTo99Min,
    protectionTier,
    estimatedPowerWatts: powerWatts,
    estimatedCostUsd: diyCost,
    commercialHepaCostUsd: commercialCost,
    costSavingsUsd: savings,
    estimatedCostInr,
    commercialHepaCostInr,
    costSavingsInr,
    filterChangeLifespanMonths: lifespanMonths,
  };
}

export interface FrugalAirHack {
  title: string;
  category: 'Kitchen' | 'Doors & Windows' | 'Dust Control' | 'Personal';
  cost: '$0 (Zero-Cost)' | '< $5';
  efficacy: string;
  instructions: string;
  scientificMechanism: string;
}

export const FRUGAL_INDOOR_HACKS: FrugalAirHack[] = [
  {
    title: 'Pre-Ignition Exhaust Ventilation',
    category: 'Kitchen',
    cost: '$0 (Zero-Cost)',
    efficacy: 'Cuts indoor ultrafine PM2.5 spike by up to 78%',
    instructions:
      'Turn on your kitchen exhaust fan or range hood 60 seconds BEFORE lighting gas burners, and leave it running for 5 minutes after cooking finishes.',
    scientificMechanism:
      'Establishes steady negative pressure convection before combustion plume starts, preventing toxic NO2 and fine aerosol spillover into living quarters.',
  },
  {
    title: 'Wet Impingement Doorway Curtains',
    category: 'Doors & Windows',
    cost: '< $5',
    efficacy: 'Traps 35-50% of coarse and fine dust at draft boundaries',
    instructions:
      'Hang a damp microfiber or heavy cotton sheet over balcony doors or drafty entrance portals. Mist with clean water twice daily.',
    scientificMechanism:
      'Inertial impaction and capillary liquid surface adhesion capture suspended airborne particulates passing through the barrier.',
  },
  {
    title: 'Electrostatic Boundary Wet Mopping',
    category: 'Dust Control',
    cost: '$0 (Zero-Cost)',
    efficacy: 'Prevents 85% of settled toxic dust re-suspension',
    instructions:
      'Never dry broom indoor rooms during smog emergencies. Use a damp mop with mild soap solution moving in outward unidirectional strokes.',
    scientificMechanism:
      'Dry sweeping aerosolizes settled heavy metal particles and micro-ash into the breathing zone. Water tension encapsulates particulates without turbulence.',
  },
  {
    title: 'Cardboard Fan Shroud Optimization',
    category: 'Personal',
    cost: '$0 (Zero-Cost)',
    efficacy: 'Increases box fan CADR efficiency by 15-22%',
    instructions:
      'Cut an 18-inch circular cardboard cutout and tape it to the front face of your box fan, leaving only the center 14-16 inches open.',
    scientificMechanism:
      'Eliminates corner vortex back-draft recirculation at the outer blade tips, forcing air strictly forward through the filter array.',
  },
];
