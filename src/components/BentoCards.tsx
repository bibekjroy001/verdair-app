import React from 'react';
import { CARD, CARD_TITLE } from './ui';

interface RoutineProps {
  headline: string;
  safeWindowLabel: string;
  trapWindowLabel: string;
  walkAdvice: string;
}

interface DetailProps {
  indoorHacks: { crBoxTargetAch: number; clearanceMinutes: number; dampMopping: string; exhaustTiming: string };
  impactLedger: { pm25SparedUg: number; cigarettesAvoided: number };
}

export const TodayCard: React.FC<{ routine: RoutineProps }> = ({ routine }) => (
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
    </div>
  </section>
);

export const DetailCards: React.FC<DetailProps> = ({ indoorHacks, impactLedger }) => (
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
  </div>
);
