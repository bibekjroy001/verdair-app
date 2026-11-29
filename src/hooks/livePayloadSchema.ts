import { z } from 'zod';
import type { LivePayload } from '../../shared/types.ts';

/** What the app accepts from /api/weather/live. server/contract.test.ts checks the real server against it. */
const Hours = z.array(z.number().nullable());

const Bar = z.object({
  hour: z.number(),
  timeLabel: z.string(),
  fraction: z.number(),
  kind: z.enum(['good', 'bad', 'neutral']),
  label: z.string(),
  detail: z.string(),
});

const InfoCard = z.object({
  title: z.string(),
  text: z.string().optional(),
  highlight: z.object({ value: z.string(), unit: z.string() }).optional(),
  bullets: z.array(z.string()).optional(),
  footnote: z.string().optional(),
});

const Display = z.object({
  headline: z.object({ label: z.string(), tone: z.enum(['good', 'ok', 'bad', 'severe']) }),
  advisory: z.string(),
  mainPollutant: z.string(),
  forecast: z
    .object({
      bars: z.array(Bar),
      currentHour: z.number(),
      summary: z.string(),
      winterNote: z.string().nullable(),
      legend: z.object({ good: z.string(), bad: z.string(), note: z.string() }),
    })
    .nullable(),
  cards: z.array(InfoCard),
});

export const LivePayloadSchema: z.ZodType<LivePayload> = z.object({
  cpcbAqi: z.number(),
  atmosphere: z.object({
    pm25: z.number(),
    pm10: z.number(),
    no2: z.number(),
    temp: z.number(),
    humidity: z.number(),
    windSpeed: z.number(),
    localHour: z.number(),
    condition: z.string(),
    observedAt: z.string().optional(),
    feelsLike: z.number().optional(),
  }),
  mixingHeights: Hours,
  hourlyFeelsLike: Hours.optional(),
  fog: z
    .object({
      level: z.enum(['very dense', 'dense', 'moderate', 'shallow']),
      minVisibilityM: z.number(),
      isActiveNow: z.boolean(),
      span: z.string(),
      label: z.string(),
    })
    .nullish(),
  plantState: z.object({
    droop: z.number(),
    turgor: z.number(),
    sootOpacity: z.number(),
    wetness: z.number(),
    frost: z.number(),
    leafColor: z.string(),
    windSpeed: z.number(),
    regimeName: z.string(),
    regimeIndex: z.number().optional(),
    sentence: z.string(),
    actionPill: z.string(),
    moodColor: z.string().optional(),
  }),
  recommendations: z.object({
    routine: z.object({
      headline: z.string(),
      safeWindowLabel: z.string(),
      worstWindowLabel: z.string(),
      walkAdvice: z.string(),
    }),
    indoorHacks: z.object({
      airChangesPerHour: z.number(),
      clearanceMinutes: z.number(),
      dampMopping: z.string(),
      exhaustTiming: z.string(),
    }),
    impactLedger: z.object({ pm25SparedUg: z.number(), cigarettesAvoided: z.number(), explanation: z.string() }),
  }),
  insightSource: z.string().optional(),
  display: Display,
});
