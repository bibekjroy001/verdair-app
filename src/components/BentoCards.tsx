import React from 'react';
import { CARD, CARD_TITLE } from './ui';
import type { Recommendations } from '../types';
import type { FogOutlook } from '../utils/fog';
import { weeklySavingKg } from '../utils/lowEmission';

export const TodayCard: React.FC<{ routine: Recommendations['routine']; fog?: FogOutlook | null }> = ({ routine, fog }) => (
  <section aria-labelledby="today-title" className="w-full max-w-xl mx-auto mt-10 px-4">
    <div className="border-t border-black/[0.08] dark:border-white/[0.1] pt-5">
      <h2 id="today-title" className={CARD_TITLE}>What to do today</h2>
      <p className="text-xl font-bold text-zinc-900 dark:text-zinc-50">{routine.headline}</p>
      <p className="mt-1 text-base text-zinc-700 dark:text-zinc-300 leading-relaxed">{routine.walkAdvice}</p>
      <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 p-2.5">
          <dt className="text-xs text-zinc-700 dark:text-zinc-400">Best time outside</dt>
          <dd className="font-semibold text-emerald-900 dark:text-emerald-300">{routine.safeWindowLabel}</dd>
        </div>
        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 p-2.5">
          <dt className="text-xs text-zinc-700 dark:text-zinc-400">Worst time</dt>
          <dd className="font-semibold text-amber-900 dark:text-amber-300">{routine.trapWindowLabel}</dd>
        </div>
      </dl>
      {fog && (
        <p role="status" className="mt-3 rounded-xl bg-zinc-100 dark:bg-zinc-800 p-2.5 text-sm text-zinc-900 dark:text-zinc-100">
          <span className="font-semibold">Fog alert: </span>{fog.label}
        </p>
      )}
    </div>
  </section>
);

export const DetailCards: React.FC<Pick<Recommendations, 'indoorHacks' | 'impactLedger'> & { winter?: boolean }> = ({ indoorHacks, impactLedger, winter }) => (
  <div className="flex flex-col gap-3">
    <section className={CARD}>
      <h3 className={CARD_TITLE}>Clean the air at home</h3>
      <p className="text-sm text-zinc-800 dark:text-zinc-100">
        A homemade filter box (Corsi-Rosenthal box) clears 90% of dust from a room in about {indoorHacks.clearanceMinutes} minutes
        <span className="text-zinc-700 dark:text-zinc-400"> ({indoorHacks.crBoxTargetAch.toFixed(1)} air changes per hour)</span>.
      </p>
      <ul className="mt-2 space-y-1 text-sm text-zinc-700 dark:text-zinc-300 list-disc pl-4">
        <li>{indoorHacks.dampMopping}</li>
        <li>{indoorHacks.exhaustTiming}</li>
      </ul>
    </section>
    <section className={CARD}>
      <h3 className={CARD_TITLE}>What a good mask blocks</h3>
      <p className="text-2xl font-black text-zinc-900 dark:text-zinc-50">
        {impactLedger.pm25SparedUg} <span className="text-xs font-medium text-zinc-700 dark:text-zinc-400">µg of fine dust</span>
      </p>
      <p className="text-sm text-zinc-700 dark:text-zinc-300 mt-1">
        About {impactLedger.cigarettesAvoided} cigarettes' worth, if you wear a well-fitted N95 mask for a day outdoors.
      </p>
    </section>
    <section className={CARD}>
      <h3 className={CARD_TITLE}>Small choices, real impact</h3>
      <ul className="space-y-1.5 text-sm text-zinc-800 dark:text-zinc-100 list-disc pl-4">
        <li>A 10 km commute by metro instead of a petrol car saves about {weeklySavingKg('car', 'metro', 10)} kg of CO2 a week.</li>
        <li>The same commute by bus instead of a motorcycle saves about {weeklySavingKg('motorcycle', 'bus', 10)} kg a week.</li>
        <li>Cook on LPG or induction instead of wood or dung cakes. Smoke from burning biomass is a major source of indoor fine dust.</li>
        <li>{winter ? 'Stay warm without smoke: layers, an electric heater or a hot-water bottle instead of burning wood, coal or waste.' : 'Never burn leaves, plastic or garbage, and switch off your engine at red lights.'}</li>
      </ul>
      <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">CO2 figures are approximate tailpipe averages per passenger-km. Ask the plant for a plan that fits your own day.</p>
    </section>
  </div>
);
