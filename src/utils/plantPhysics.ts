/**
 * Botanical Bio-Sentinel Physics Engine
 * Models Ficus Elastica & Peace Lily cellular turgor, stomatal defense,
 * foliar chlorosis, and soot particulate deposition under atmospheric stress.
 */

import type { AirQualityMetrics } from '../services/openMeteoService';

export type PlantBioStage = 'thriving' | 'mild_stress' | 'stomata_clogged' | 'severe_smog' | 'hazardous';
export type WeatherEffectMode = 'clear' | 'snow' | 'rain' | 'smog';

export interface PlantBioStatus {
  stage: PlantBioStage;
  label: string;
  leafAngleDeg: number;
  tipCurlFactor: number;
  chlorophyllColor: string;
  highlightColor: string;
  shadowColor: string;
  marginBrowning: boolean;
  sootDustOpacity: number;
  swayDurationSec: number;
  turgorScore: number; // 0 to 100
  clinicalDescription: string;
  weatherMode: WeatherEffectMode;
}

export function resolveWeatherMode(
  temperature: number,
  humidity: number,
  aqi: number,
  pm25: number,
  isMorningTrap: boolean
): WeatherEffectMode {
  if (temperature <= 1) return 'snow';
  if (humidity >= 85) return 'rain';
  if (aqi > 150 || pm25 > 90 || isMorningTrap) return 'smog';
  return 'clear';
}

export function computePlantBioStatus(
  aqi: number,
  pm25: number,
  temperature: number,
  isMorningTrap: boolean,
  humidity = 50
): PlantBioStatus {
  const weatherMode = resolveWeatherMode(temperature, humidity, aqi, pm25, isMorningTrap);

  if (aqi <= 50 && pm25 <= 30) {
    return {
      stage: 'thriving',
      label: 'Thriving & Transpiring',
      leafAngleDeg: 0,
      tipCurlFactor: 0.0,
      chlorophyllColor: '#22c55e',
      highlightColor: '#86efac',
      shadowColor: '#15803d',
      marginBrowning: false,
      sootDustOpacity: 0,
      swayDurationSec: 4.5,
      turgorScore: 98,
      clinicalDescription: 'Stomata wide open; active transpiration and indoor oxygenation.',
      weatherMode,
    };
  }

  if (aqi <= 100 || pm25 <= 60) {
    return {
      stage: 'mild_stress',
      label: 'Mild Stomatal Defense',
      leafAngleDeg: -8,
      tipCurlFactor: 0.15,
      chlorophyllColor: '#65a30d',
      highlightColor: '#bef264',
      shadowColor: '#3f6212',
      marginBrowning: false,
      sootDustOpacity: 0.1,
      swayDurationSec: 5.5,
      turgorScore: 82,
      clinicalDescription: 'Slight stomatal constriction to conserve internal moisture against fine dust.',
      weatherMode,
    };
  }

  if (aqi <= 200 || pm25 <= 120) {
    return {
      stage: 'stomata_clogged',
      label: 'Stomata Clogged & Yellowing',
      leafAngleDeg: -22,
      tipCurlFactor: 0.45,
      chlorophyllColor: '#ca8a04',
      highlightColor: '#fde047',
      shadowColor: '#854d0e',
      marginBrowning: true,
      sootDustOpacity: 0.35,
      swayDurationSec: 7,
      turgorScore: 58,
      clinicalDescription: 'Particulate matter accumulating on cuticle; chlorophyll synthesis inhibited.',
      weatherMode,
    };
  }

  if (aqi <= 300 || isMorningTrap) {
    return {
      stage: 'severe_smog',
      label: 'Smog Inversion Wilting',
      leafAngleDeg: -38,
      tipCurlFactor: 0.75,
      chlorophyllColor: '#854d0e',
      highlightColor: '#ca8a04',
      shadowColor: '#451a03',
      marginBrowning: true,
      sootDustOpacity: 0.65,
      swayDurationSec: 9,
      turgorScore: 34,
      clinicalDescription: 'Severe turgor loss; nocturnal temperature inversion trapping toxic ground aerosols.',
      weatherMode,
    };
  }

  return {
    stage: 'hazardous',
    label: 'Critical Desiccation & Choked',
    leafAngleDeg: -52,
    tipCurlFactor: 1.0,
    chlorophyllColor: '#523419',
    highlightColor: '#854d0e',
    shadowColor: '#271103',
    marginBrowning: true,
    sootDustOpacity: 0.88,
    swayDurationSec: 12,
    turgorScore: 12,
    clinicalDescription: 'Emergency cellular stress; acute particulate choking. Immediate filtration required.',
    weatherMode,
  };
}

export function extractPlantMetrics(metrics: AirQualityMetrics, isTrapHour: boolean): PlantBioStatus {
  return computePlantBioStatus(
    metrics.aqiResult.aqi,
    metrics.pm25,
    metrics.temperature,
    isTrapHour,
    metrics.humidity
  );
}

export const STAGE_STYLES: Record<PlantBioStage, { dot: string; badge: string }> = {
  thriving: { dot: 'bg-emerald-500', badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' },
  mild_stress: { dot: 'bg-lime-500', badge: 'bg-lime-100 text-lime-800 dark:bg-lime-950 dark:text-lime-300' },
  stomata_clogged: { dot: 'bg-amber-500', badge: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' },
  severe_smog: { dot: 'bg-rose-500', badge: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300' },
  hazardous: { dot: 'bg-rose-500', badge: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300' },
};
