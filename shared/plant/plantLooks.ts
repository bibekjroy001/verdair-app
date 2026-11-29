import type { PlantStatePayload } from '../types.ts';

/** The scenes the plant can show. The numbers are shared with the plant drawing code. */
export const REGIME = {
  SMOG: 0,
  CLEAR: 1,
  FOG: 2,
  HAZE: 3,
  DUST: 4,
  RAIN: 5,
  FROST: 6,
  HEAT: 7,
} as const;

/** How the plant looks in one scene. `droop` is negative when the leaves stand up straight. */
export type Look = Pick<
  PlantStatePayload,
  'droop' | 'turgor' | 'sootOpacity' | 'wetness' | 'frost' | 'leafColor' | 'windSpeed' | 'regimeName' | 'moodColor'
>;

export const LOOKS: Record<number, Look> = {
  [REGIME.FROST]: {
    droop: 0.25,
    turgor: 65,
    sootOpacity: 0.1,
    wetness: 0.05,
    frost: 0.85,
    leafColor: '#2d6a4f',
    windSpeed: 8,
    regimeName: 'Freezing Frost',
    moodColor: '#38bdf8',
  },
  [REGIME.DUST]: {
    droop: 0.55,
    turgor: 50,
    sootOpacity: 0.5,
    wetness: 0,
    frost: 0,
    leafColor: '#8a7a45',
    windSpeed: 12,
    regimeName: 'Dust Storm',
    moodColor: '#d97706',
  },
  [REGIME.RAIN]: {
    droop: -0.15,
    turgor: 98,
    sootOpacity: 0,
    wetness: 0.95,
    frost: 0,
    leafColor: '#1e6b37',
    windSpeed: 14,
    regimeName: 'Fresh Rain',
    moodColor: '#60a5fa',
  },
  [REGIME.SMOG]: {
    droop: 0.75,
    turgor: 35,
    sootOpacity: 0.72,
    wetness: 0,
    frost: 0,
    leafColor: '#8a6828',
    windSpeed: 4,
    regimeName: 'Morning Smog',
    moodColor: '#ef4444',
  },
  [REGIME.FOG]: {
    droop: 0.05,
    turgor: 80,
    sootOpacity: 0,
    wetness: 0.35,
    frost: 0,
    leafColor: '#3f7a55',
    windSpeed: 3,
    regimeName: 'Heavy Fog',
    moodColor: '#94a3b8',
  },
  [REGIME.HEAT]: {
    droop: 0.5,
    turgor: 45,
    sootOpacity: 0,
    wetness: 0,
    frost: 0,
    leafColor: '#9a8a2d',
    windSpeed: 6,
    regimeName: 'Summer Heat',
    moodColor: '#f97316',
  },
  [REGIME.HAZE]: {
    droop: 0.45,
    turgor: 55,
    sootOpacity: 0.45,
    wetness: 0,
    frost: 0,
    leafColor: '#7a8532',
    windSpeed: 6,
    regimeName: 'Smoky Haze',
    moodColor: '#f59e0b',
  },
  [REGIME.CLEAR]: {
    droop: -0.18,
    turgor: 96,
    sootOpacity: 0,
    wetness: 0,
    frost: 0,
    leafColor: '#2ca854',
    windSpeed: 12,
    regimeName: 'Clear Breeze',
    moodColor: '#22c55e',
  },
};

export interface Mood {
  isNight: boolean;
  isPolluted: boolean;
  /** Mild enough outside to open a window: not too cold or hot, and the air is fine. */
  isWindowSafe: boolean;
}

export type Words = Pick<PlantStatePayload, 'sentence' | 'actionPill'>;

const KEEP_WINDOWS_SHUT = 'Keep windows shut';

function clearSentence({ isPolluted, isNight }: Mood): string {
  if (isPolluted) return 'The air is only so-so today. My leaves feel fine.';
  return isNight ? 'The night air is clean and calm.' : 'Warm sunshine and clean air. My leaves feel great.';
}

function clearActionPill({ isWindowSafe, isPolluted }: Mood): string {
  if (isWindowSafe) return 'Open a window';
  return isPolluted ? 'Keep outings short' : 'Dress for the weather';
}

/** What the plant says in each scene. Rain and fog only warn when the air is also polluted. */
export const WORDS: Record<number, (mood: Mood) => Words> = {
  [REGIME.FROST]: ({ isNight }) => ({
    sentence: isNight ? 'Freezing night air is settling over the city.' : 'Freezing air has frosted my leaves.',
    actionPill: 'Keep rooms warm',
  }),
  [REGIME.DUST]: () => ({
    sentence: 'Dust is blowing through the air and settling on my leaves.',
    actionPill: KEEP_WINDOWS_SHUT,
  }),
  [REGIME.RAIN]: ({ isPolluted }) => ({
    sentence: isPolluted
      ? 'Rain is falling, but the air is still polluted.'
      : 'Rain is washing the dust out of the air. It feels crisp.',
    actionPill: isPolluted ? KEEP_WINDOWS_SHUT : 'Enjoy fresh air',
  }),
  [REGIME.SMOG]: () => ({
    sentence: 'Smoke and dust are stuck close to the ground. My leaves feel heavy and sooty.',
    actionPill: 'Keep windows sealed',
  }),
  [REGIME.FOG]: ({ isPolluted }) => ({
    sentence: isPolluted
      ? 'Fog is hanging low and the air is polluted too.'
      : 'Thick fog is resting on my leaves. It is hard to see far.',
    actionPill: isPolluted ? KEEP_WINDOWS_SHUT : 'Take it slow',
  }),
  [REGIME.HEAT]: () => ({
    sentence: 'The heat is wearing me out. My leaves are drooping.',
    actionPill: 'Stay cool and hydrated',
  }),
  [REGIME.HAZE]: () => ({
    sentence: 'A haze of fine dust is hanging in the air today.',
    actionPill: 'Run air purifier',
  }),
  [REGIME.CLEAR]: (mood) => ({
    sentence: clearSentence(mood),
    actionPill: clearActionPill(mood),
  }),
};
