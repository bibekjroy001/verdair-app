/**
 * CPCB (Central Pollution Control Board, India) AQI Calculation Engine
 * Implements National Air Quality Index (NAQI) piecewise linear formula:
 * I = [ (I_hi - I_lo) / (B_hi - B_lo) ] * (C - B_lo) + I_lo
 */

export interface Breakpoint {
  bLo: number;
  bHi: number;
  iLo: number;
  iHi: number;
}

export interface AqiCategory {
  category: 'Good' | 'Satisfactory' | 'Moderate' | 'Poor' | 'Very Poor' | 'Severe' | 'Severe+';
  color: string;
  bgColor: string;
  textColor: string;
  healthAdvisory: string;
}

// CPCB 24-hour Breakpoints for primary criteria pollutants (ug/m3, except CO which is mg/m3)
export const CPCB_BREAKPOINTS: Record<string, Breakpoint[]> = {
  pm25: [
    { bLo: 0, bHi: 30, iLo: 0, iHi: 50 },
    { bLo: 31, bHi: 60, iLo: 51, iHi: 100 },
    { bLo: 61, bHi: 90, iLo: 101, iHi: 200 },
    { bLo: 91, bHi: 120, iLo: 201, iHi: 300 },
    { bLo: 121, bHi: 250, iLo: 301, iHi: 400 },
    { bLo: 251, bHi: 380, iLo: 401, iHi: 500 },
  ],
  pm10: [
    { bLo: 0, bHi: 50, iLo: 0, iHi: 50 },
    { bLo: 51, bHi: 100, iLo: 51, iHi: 100 },
    { bLo: 101, bHi: 250, iLo: 101, iHi: 200 },
    { bLo: 251, bHi: 350, iLo: 201, iHi: 300 },
    { bLo: 351, bHi: 430, iLo: 301, iHi: 400 },
    { bLo: 431, bHi: 550, iLo: 401, iHi: 500 },
  ],
  no2: [
    { bLo: 0, bHi: 40, iLo: 0, iHi: 50 },
    { bLo: 41, bHi: 80, iLo: 51, iHi: 100 },
    { bLo: 81, bHi: 180, iLo: 101, iHi: 200 },
    { bLo: 181, bHi: 280, iLo: 201, iHi: 300 },
    { bLo: 281, bHi: 400, iLo: 301, iHi: 400 },
    { bLo: 401, bHi: 550, iLo: 401, iHi: 500 },
  ],
  co: [
    { bLo: 0, bHi: 1.0, iLo: 0, iHi: 50 },
    { bLo: 1.1, bHi: 2.0, iLo: 51, iHi: 100 },
    { bLo: 2.1, bHi: 10.0, iLo: 101, iHi: 200 },
    { bLo: 10.1, bHi: 17.0, iLo: 201, iHi: 300 },
    { bLo: 17.1, bHi: 34.0, iLo: 301, iHi: 400 },
    { bLo: 34.1, bHi: 50.0, iLo: 401, iHi: 500 },
  ],
};

// US EPA Breakpoints for PM2.5 (ug/m3)
export const US_EPA_PM25_BREAKPOINTS: Breakpoint[] = [
  { bLo: 0.0, bHi: 12.0, iLo: 0, iHi: 50 },
  { bLo: 12.1, bHi: 35.4, iLo: 51, iHi: 100 },
  { bLo: 35.5, bHi: 55.4, iLo: 101, iHi: 150 },
  { bLo: 55.5, bHi: 150.4, iLo: 151, iHi: 200 },
  { bLo: 150.5, bHi: 250.4, iLo: 201, iHi: 300 },
  { bLo: 250.5, bHi: 500.4, iLo: 301, iHi: 500 },
];

/**
 * Piecewise linear sub-index calculator
 */
export function calculateSubIndex(concentration: number, pollutant: 'pm25' | 'pm10' | 'no2' | 'co'): number {
  if (concentration < 0) return 0;
  const table = CPCB_BREAKPOINTS[pollutant];
  if (!table || table.length === 0) return 0;

  const first = table[0];
  if (concentration < first.bLo) return 0;

  // CPCB ranges leave gaps (e.g. 30 -> 31). Pick the first range whose upper
  // bound covers the reading and clamp into it, so no concentration maps to 0.
  const bp = table.find((range) => concentration <= range.bHi);
  if (!bp) {
    // Above the top breakpoint: keep the existing proportional extrapolation.
    const top = table[table.length - 1];
    const rate = (top.iHi - top.iLo) / (top.bHi - top.bLo);
    return Math.min(Math.round(top.iHi + (concentration - top.bHi) * rate), 800);
  }

  const clamped = Math.max(bp.bLo, concentration);
  return Math.round(((bp.iHi - bp.iLo) / (bp.bHi - bp.bLo)) * (clamped - bp.bLo) + bp.iLo);
}

/**
 * US EPA PM2.5 AQI calculation
 */
export function calculateUsEpaAqi(pm25: number): number {
  if (pm25 < 0) return 0;
  for (const bp of US_EPA_PM25_BREAKPOINTS) {
    if (pm25 >= bp.bLo && pm25 <= bp.bHi) {
      const aqi = ((bp.iHi - bp.iLo) / (bp.bHi - bp.bLo)) * (pm25 - bp.bLo) + bp.iLo;
      return Math.round(aqi);
    }
  }
  const top = US_EPA_PM25_BREAKPOINTS[US_EPA_PM25_BREAKPOINTS.length - 1];
  if (pm25 > top.bHi) {
    return Math.min(Math.round(500 + (pm25 - top.bHi)), 999);
  }
  return 0;
}

/**
 * Categorize CPCB AQI value
 */
export function getCpcbCategory(aqi: number): AqiCategory {
  if (aqi <= 50) {
    return {
      category: 'Good',
      color: '#10b981', // emerald-500
      bgColor: 'bg-emerald-950/40 border-emerald-500/30',
      textColor: 'text-emerald-400',
      healthAdvisory: 'Air quality is minimal risk. Enjoy outdoor activities freely.',
    };
  } else if (aqi <= 100) {
    return {
      category: 'Satisfactory',
      color: '#84cc16', // lime-500
      bgColor: 'bg-lime-950/40 border-lime-500/30',
      textColor: 'text-lime-400',
      healthAdvisory: 'Minor breathing discomfort to sensitive people with lung/heart disease.',
    };
  } else if (aqi <= 200) {
    return {
      category: 'Moderate',
      color: '#eab308', // yellow-500
      bgColor: 'bg-yellow-950/40 border-yellow-500/30',
      textColor: 'text-yellow-400',
      healthAdvisory: 'Breathing discomfort to people with lungs, asthma and heart diseases.',
    };
  } else if (aqi <= 300) {
    return {
      category: 'Poor',
      color: '#f97316', // orange-500
      bgColor: 'bg-orange-950/40 border-orange-500/30',
      textColor: 'text-orange-400',
      healthAdvisory: 'Breathing discomfort to most people on prolonged exposure.',
    };
  } else if (aqi <= 400) {
    return {
      category: 'Very Poor',
      color: '#ef4444', // red-500
      bgColor: 'bg-red-950/40 border-red-500/30',
      textColor: 'text-red-400',
      healthAdvisory: 'Respiratory illness on prolonged exposure. Pronounced effect on lung & heart patients.',
    };
  } else if (aqi <= 500) {
    return {
      category: 'Severe',
      color: '#dc2626', // red-600
      bgColor: 'bg-rose-950/60 border-rose-600/50',
      textColor: 'text-rose-400',
      healthAdvisory: 'Affects healthy people and seriously impacts those with existing diseases. Emergency level.',
    };
  } else {
    return {
      category: 'Severe+',
      color: '#991b1b', // maroon
      bgColor: 'bg-red-950/80 border-red-700',
      textColor: 'text-red-300',
      healthAdvisory: 'Public health emergency. Immediate hazardous toxicity. Mask and seal indoors!',
    };
  }
}

export interface ComprehensiveAqiResult {
  aqi: number;
  dominantPollutant: 'pm25' | 'pm10' | 'no2' | 'co';
  subIndices: {
    pm25: number;
    pm10: number;
    no2: number;
    co: number;
  };
  category: AqiCategory;
  usEpaAqi: number;
}

/**
 * Calculates complete CPCB AQI from multiple pollutant concentrations
 */
export function calculateOverallAqi(pollutants: {
  pm25: number;
  pm10?: number;
  no2?: number;
  co?: number;
}): ComprehensiveAqiResult {
  const pm25Sub = calculateSubIndex(pollutants.pm25, 'pm25');
  const pm10Sub = pollutants.pm10 !== undefined ? calculateSubIndex(pollutants.pm10, 'pm10') : 0;
  const no2Sub = pollutants.no2 !== undefined ? calculateSubIndex(pollutants.no2, 'no2') : 0;
  const coSub = pollutants.co !== undefined ? calculateSubIndex(pollutants.co, 'co') : 0;

  const subIndices = { pm25: pm25Sub, pm10: pm10Sub, no2: no2Sub, co: coSub };

  let maxSub = pm25Sub;
  let dominant: 'pm25' | 'pm10' | 'no2' | 'co' = 'pm25';

  if (pm10Sub > maxSub) {
    maxSub = pm10Sub;
    dominant = 'pm10';
  }
  if (no2Sub > maxSub) {
    maxSub = no2Sub;
    dominant = 'no2';
  }
  if (coSub > maxSub) {
    maxSub = coSub;
    dominant = 'co';
  }

  const category = getCpcbCategory(maxSub);
  const usEpa = calculateUsEpaAqi(pollutants.pm25);

  return {
    aqi: maxSub,
    dominantPollutant: dominant,
    subIndices,
    category,
    usEpaAqi: usEpa,
  };
}
