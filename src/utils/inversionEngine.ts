/**
 * Atmospheric Inversion & Diurnal Boundary Layer Engine
 * Models nocturnal radiative ground traps, boundary layer mixing height,
 * and identifies optimal convective "Solar Clean-Air Windows".
 */

export interface HourlyAtmosphericProfile {
  hour: number; // 0-23
  timeLabel: string;
  mixingHeightMeters: number; // Planetary boundary layer depth (m)
  inversionStrength: number; // 0-100%
  stabilityClass: 'A' | 'B' | 'C' | 'D' | 'E' | 'F'; // Pasquill-Gifford stability
  phase: 'NOCTURNAL_COOLING' | 'MORNING_TRAP' | 'SOLAR_MIXING' | 'AFTERNOON_OPTIMAL' | 'EVENING_DESCENT';
  isMorningTrap: boolean;
  isSolarWindow: boolean;
  dispersionFactor: number; // 0.1 to 1.0 (higher = better pollutant dispersal)
  recommendedOutdoorAction: 'AVOID' | 'LIMIT' | 'ACCEPTABLE' | 'BEST_TIME';
}

export interface InversionAnalysis {
  currentHour: number;
  currentProfile: HourlyAtmosphericProfile;
  hourlyTimeline: HourlyAtmosphericProfile[];
  morningTrapWindow: { startHour: number; endHour: number; label: string };
  solarWindow: { startHour: number; endHour: number; label: string };
  inversionHazardLevel: 'LOW' | 'MODERATE' | 'SEVERE' | 'CRITICAL';
  summaryAdvisory: string;
}

/**
 * Diurnal boundary layer model based on solar heating cycle and ground radiation.
 * In Indo-Gangetic and urban basins:
 * - 06:00 to 10:30 AM: Ground radiation inversion traps surface vehicle/cooking/stubble emissions.
 * - 12:45 to 15:15 PM: Solar heating maximizes thermal convection and boundary layer height (800-1500m).
 */
export function computeDiurnalBoundaryLayer(baseAqi: number = 220): InversionAnalysis {
  const currentHour = new Date().getHours();
  const timeline: HourlyAtmosphericProfile[] = [];

  for (let h = 0; h < 24; h++) {
    let mixingHeight = 120; // default night shallow layer (meters)
    let inversionStrength = 85;
    let stability: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' = 'F'; // Extremely stable at night
    let phase: HourlyAtmosphericProfile['phase'] = 'NOCTURNAL_COOLING';
    let isMorningTrap = false;
    let isSolarWindow = false;
    let dispersion = 0.2;
    let action: HourlyAtmosphericProfile['recommendedOutdoorAction'] = 'AVOID';

    if (h >= 0 && h < 6) {
      phase = 'NOCTURNAL_COOLING';
      mixingHeight = 80 + h * 5;
      inversionStrength = 85 + (6 - h) * 2;
      stability = 'F';
      dispersion = 0.22;
      action = 'AVOID';
    } else if (h >= 6 && h <= 10) {
      phase = 'MORNING_TRAP';
      isMorningTrap = true;
      // Inversion is strongest as sun just rises and traps rush-hour cold air near surface
      mixingHeight = 90 + (h - 6) * 45; // 90m to 270m
      inversionStrength = h === 7 || h === 8 ? 96 : 88;
      stability = 'E'; // Stable
      dispersion = 0.18; // worst surface accumulation
      action = 'AVOID';
    } else if (h === 11 || h === 12) {
      phase = 'SOLAR_MIXING';
      mixingHeight = 450 + (h - 10) * 250; // 450m to 950m
      inversionStrength = 40 - (h - 10) * 15;
      stability = 'C'; // Slightly unstable
      dispersion = 0.65;
      action = 'ACCEPTABLE';
    } else if (h >= 13 && h <= 15) {
      phase = 'AFTERNOON_OPTIMAL';
      isSolarWindow = true;
      // Peak solar convective venting
      mixingHeight = 1100 + (h === 14 ? 350 : 200); // 1300-1450m
      inversionStrength = 10;
      stability = 'A'; // Highly convective & unstable
      dispersion = 0.95; // maximum vertical dilution
      action = 'BEST_TIME';
    } else if (h >= 16 && h <= 18) {
      phase = 'EVENING_DESCENT';
      mixingHeight = 650 - (h - 15) * 150; // 650m to 200m
      inversionStrength = 45 + (h - 15) * 15;
      stability = 'D'; // Neutral
      dispersion = 0.5;
      action = 'LIMIT';
    } else {
      // 19 to 23
      phase = 'NOCTURNAL_COOLING';
      mixingHeight = 160 - (h - 19) * 15;
      inversionStrength = 75 + (h - 19) * 3;
      stability = 'E';
      dispersion = 0.3;
      action = 'AVOID';
    }

    const timeLabel = `${h.toString().padStart(2, '0')}:00`;

    timeline.push({
      hour: h,
      timeLabel,
      mixingHeightMeters: Math.round(mixingHeight),
      inversionStrength: Math.min(100, Math.max(0, inversionStrength)),
      stabilityClass: stability,
      phase,
      isMorningTrap,
      isSolarWindow,
      dispersionFactor: Number(dispersion.toFixed(2)),
      recommendedOutdoorAction: action,
    });
  }

  const currentProfile = timeline[currentHour];

  let hazardLevel: InversionAnalysis['inversionHazardLevel'] = 'LOW';
  if (baseAqi > 300 && currentProfile.isMorningTrap) {
    hazardLevel = 'CRITICAL';
  } else if (currentProfile.inversionStrength >= 80) {
    hazardLevel = 'SEVERE';
  } else if (currentProfile.inversionStrength >= 40) {
    hazardLevel = 'MODERATE';
  }

  let summaryAdvisory = '';
  if (currentProfile.isMorningTrap) {
    summaryAdvisory =
      'Ground Thermal Inversion Trap in effect (06:00-10:30). High surface particulate concentration. Strictly stay indoors with filtration.';
  } else if (currentProfile.isSolarWindow) {
    summaryAdvisory =
      'Solar Convective Window active (12:45-15:15). Deep mixing layer (>1,200m) naturally dilutes surface toxins. Ideal window for essential transit/errands.';
  } else {
    summaryAdvisory =
      'Transitional diurnal boundary layer. Atmospheric dispersion is moderate. Keep indoor purifiers active.';
  }

  return {
    currentHour,
    currentProfile,
    hourlyTimeline: timeline,
    morningTrapWindow: {
      startHour: 6,
      endHour: 10,
      label: 'Morning Inversion Trap (06:00 - 10:30 AM)',
    },
    solarWindow: {
      startHour: 13,
      endHour: 15,
      label: 'Solar Clean-Air Window (12:45 - 15:15 PM)',
    },
    inversionHazardLevel: hazardLevel,
    summaryAdvisory,
  };
}
