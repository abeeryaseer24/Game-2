/**
 * A deliberately light, lagged economy. Policies ramp in over their lag,
 * hold for their duration, then fade. Monthly figures move part-way toward a
 * target, so nothing snaps.
 */
import { addStat } from './effects';
import { clamp } from './memory';
import type { Rng } from './rng';
import type { GameState, PolicyEffect, PolicySpec } from './types';

export function addPolicy(s: GameState, spec: PolicySpec): void {
  s.economy.pipeline.push({ ...spec, startDay: s.meta.day });
}

export function policyStrength(p: PolicyEffect, day: number): number {
  const t = day - p.startDay;
  if (t <= 0) return 0;
  const lag = Math.max(1, p.lagDays);
  if (t < lag) return t / lag;
  const holdEnd = lag + p.durationDays;
  if (t <= holdEnd) return 1;
  return Math.max(0, 1 - (t - holdEnd) / lag);
}

function policyExpired(p: PolicyEffect, day: number): boolean {
  return day - p.startDay > 2 * Math.max(1, p.lagDays) + p.durationDays;
}

function pipelineSum(s: GameState, key: 'growth' | 'inflation' | 'deficit'): number {
  return s.economy.pipeline.reduce((a, p) => a + p[key] * policyStrength(p, s.meta.day), 0);
}

export function tickEconomyMonthly(s: GameState, r: Rng): void {
  const e = s.economy;
  e.pipeline = e.pipeline.filter((p) => !policyExpired(p, s.meta.day));
  const gap = e.gdpGrowth - e.trendGrowth;
  e.gdpGrowth += 0.3 * (e.trendGrowth + pipelineSum(s, 'growth') - e.gdpGrowth) + r.normal(0, 0.1);
  e.inflation += 0.3 * (e.targetInflation + pipelineSum(s, 'inflation') + 0.1 * gap - e.inflation) + r.normal(0, 0.05);
  e.unemployment += 0.3 * (e.naturalUnemployment - 0.4 * gap - e.unemployment) + r.normal(0, 0.03);
  e.unemployment = clamp(1, 40, e.unemployment);
  // The ordinary deficit is borrowed and lands on the debt; the treasury only feels your extra spending.
  const extra = pipelineSum(s, 'deficit') / 12;
  const monthlyDeficit = e.baseDeficit / 12 + extra;
  addStat(s, 'treasury', -extra);
  e.gdp *= 1 + e.gdpGrowth / 1200;
  if (!s.budget) e.debtToGdp = clamp(0, 400, e.debtToGdp + (monthlyDeficit / e.gdp) * 100);
}

export function tickOpinionMonthly(s: GameState, r: Rng): void {
  const e = s.economy;
  const player = s.characters[s.meta.playerId];
  const ownFactions = Object.values(s.factions).filter((f) => f.partyId === player?.partyId);
  const mood = ownFactions.length ? ownFactions.reduce((a, f) => a + f.mood * f.strength, 0) / ownFactions.length : 0;
  const economy =
    4 * (e.gdpGrowth - e.trendGrowth) - 3 * (e.inflation - e.targetInflation) - 2.5 * (e.unemployment - e.naturalUnemployment);
  // In government you own the economy; in opposition the government's failures are your gain.
  const governing = s.meta.role === 'head' || s.meta.role === 'juniorPartner';
  // A new president gets a honeymoon that fades over the first year in office.
  const inOffice = s.meta.role === 'head' && s.meta.termStart ? (Date.parse(s.meta.date) - Date.parse(s.meta.termStart)) / 86400000 : 9999;
  const honeymoon = inOffice < 365 ? 7 * (1 - inOffice / 365) : 0;
  const target = (governing ? 50 + economy + honeymoon : 44 - 0.5 * economy) + mood * 5;
  addStat(s, 'approval', 0.25 * (target - s.stats.approval) + r.normal(0, 1));
  const crackdowns = typeof s.flags.openCrackdowns === 'number' ? s.flags.openCrackdowns : 0;
  addStat(s, 'stability', 0.2 * (55 + s.stats.approval * 0.2 - 10 * crackdowns - s.stats.stability));
}
