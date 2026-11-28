import type { LivePayload, Place } from '../types';
import { getRoutineAdvice } from './airQualityAdvice';
import { findPresetMatch } from './locationMatch';

interface Preset {
  lat: number;
  lon: number;
  aqi: number;
  pm25: number;
  pm10: number;
  no2: number;
  temp: number;
  humidity: number;
  wind: number;
  regime: string;
  regimeIdx: number;
  sentence: string;
  action: string;
  mood: string;
}

const PRESETS: Preset[] = [
  { lat: 28.6139, lon: 77.209, aqi: 364, pm25: 203, pm10: 210, no2: 60, temp: 19, humidity: 72, wind: 4, regime: 'Morning Smog', regimeIdx: 0, sentence: 'Smoke and dust are stuck close to the ground. My leaves feel heavy and sooty.', action: 'Keep windows sealed', mood: '#ef4444' },
  { lat: 21.3069, lon: -157.8583, aqi: 18, pm25: 7, pm10: 12, no2: 8, temp: 26, humidity: 55, wind: 14, regime: 'Clear Breeze', regimeIdx: 1, sentence: 'Ocean breezes keep the air clean. My leaves feel great.', action: 'Open a window', mood: '#22c55e' },
  { lat: 51.5074, lon: -0.1278, aqi: 24, pm25: 11, pm10: 18, no2: 15, temp: 9, humidity: 68, wind: 12, regime: 'Clear Breeze', regimeIdx: 1, sentence: 'Fresh sea air is moving through. The air is clean.', action: 'Open a window', mood: '#22c55e' },
  { lat: 40.7608, lon: -111.891, aqi: 78, pm25: 26, pm10: 42, no2: 28, temp: 2, humidity: 60, wind: 6, regime: 'Freezing Frost', regimeIdx: 6, sentence: 'Freezing air has frosted my leaves. The air itself is fairly clean.', action: 'Keep rooms warm', mood: '#38bdf8' },
  { lat: 39.9042, lon: 116.4074, aqi: 115, pm25: 48, pm10: 85, no2: 42, temp: 6, humidity: 45, wind: 8, regime: 'Smoky Haze', regimeIdx: 3, sentence: 'A haze of fine dust is hanging in the air today.', action: 'Run air purifier', mood: '#f59e0b' },
];

const SEVERE_AQI = 250;
const FROST_REGIME = 6;

/** Used only when the API is unreachable, and only for the five cities it has measured values for. */
export function offlinePayload(place: Place): LivePayload | null {
  const p = findPresetMatch(PRESETS, place);
  if (!p) return null;
  const severe = p.aqi > SEVERE_AQI;
  const frost = p.regimeIdx === FROST_REGIME;
  return {
    cpcbAqi: p.aqi,
    atmosphere: { pm25: p.pm25, pm10: p.pm10, no2: p.no2, temp: p.temp, humidity: p.humidity, windSpeed: p.wind, localHour: new Date().getHours(), condition: 'Saved sample' },
    mixingHeights: [],
    plantState: {
      droop: severe ? 0.75 : frost ? 0.25 : -0.18,
      turgor: severe ? 35 : 96,
      sootOpacity: severe ? 0.72 : 0,
      wetness: 0,
      frost: frost ? 0.85 : 0,
      leafColor: severe ? '#8a6828' : frost ? '#2d6a4f' : '#2ca854',
      windSpeed: p.wind,
      regimeName: p.regime,
      regimeIndex: p.regimeIdx,
      sentence: p.sentence,
      actionPill: p.action,
      moodColor: p.mood,
    },
    recommendations: {
      routine: getRoutineAdvice({ aqi: p.aqi }),
      indoorHacks: {
        crBoxTargetAch: Math.max(2.5, Math.min(6.5, p.aqi / 50)),
        clearanceMinutes: Math.round(26 * (150 / Math.max(80, p.aqi))),
        dampMopping: p.aqi > 200 ? 'Wipe floors with wet microfiber; avoid dry brooms.' : 'Normal cleaning routine.',
        exhaustTiming: 'Run kitchen fan 1 min before lighting stove.',
      },
      impactLedger: {
        pm25SparedUg: Math.round(p.pm25 * 1.8 * 0.95),
        cigarettesAvoided: Number(((p.pm25 / 22) * 0.4).toFixed(2)),
      },
    },
  };
}
