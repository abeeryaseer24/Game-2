/**
 * Public finances: revenue and spending lines, the debt and its ceiling,
 * the central bank, and the market indicators everyone watches.
 */
import { governingParty } from './congress';
import { closeCrisis, openCrisis } from './crises';
import { addStat } from './effects';
import { addFact } from './facts';
import { log } from './log';
import { clamp } from './memory';
import { getPack } from './pack';
import type { Rng } from './rng';
import { castRoles, findStorylet, fireStorylet } from './storylets';
import type { GameState } from './types';

export interface Budget {
  /** $bn a year */
  revenue: Record<string, number>;
  spending: Record<string, number>;
  /** $bn */
  debt: number;
  debtLimit: number;
  /** Central bank policy rate, % */
  rate: number;
  /** Average interest paid on the debt, % */
  effectiveRate: number;
  index: number;
  yield10: number;
  confidence: number;
  /** Months of pressure on the central bank still working. */
  pressure: number;
  defaultCrisisId: string | null;
}

export const LINE_LABEL: Record<string, string> = {
  income: 'Income tax',
  payroll: 'Payroll taxes',
  corporate: 'Corporate tax',
  tariffs: 'Tariffs and customs',
  otherRevenue: 'Other revenue',
  socialSecurity: 'Social Security',
  health: 'Medicare and Medicaid',
  defense: 'Defence',
  interest: 'Interest on the debt',
  discretionary: 'Agencies and programmes',
  otherSpending: 'Other mandatory spending',
};

export const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);

export function deficit(b: Budget): number {
  return sum(b.spending) - sum(b.revenue);
}

/** Whether the governing party holds every chamber (budgets then pass whole). */
export function trifecta(s: GameState): boolean {
  const gov = governingParty(s);
  return gov !== null && s.legislature.chambers.every((c) => (c.byParty[gov] ?? 0) > c.seats / 2);
}

/** A change to one budget line; without both chambers it is halved in negotiation. */
export function changeLine(s: GameState, line: string, delta: number): number {
  const b = s.budget;
  if (!b) return 0;
  const applied = trifecta(s) ? delta : delta / 2;
  if (line in b.revenue) b.revenue[line] = Math.max(0, (b.revenue[line] ?? 0) + applied);
  else if (line in b.spending) b.spending[line] = Math.max(0, (b.spending[line] ?? 0) + applied);
  else return 0;
  // Money moves the economy: tax cuts and spending lift growth now and cost later.
  const stimulus = line in b.revenue ? -applied : applied;
  s.economy.pipeline.push({ label: `Budget: ${LINE_LABEL[line] ?? line}`, growth: stimulus / 1000, inflation: stimulus / 3000, deficit: 0, lagDays: 120, durationDays: 730, startDay: s.meta.day });
  return applied;
}

function fireFinanceStorylet(s: GameState, r: Rng, id: string): void {
  const st = findStorylet(getPack(s.meta.countryId).storylets, id);
  if (!st) return;
  const cast = castRoles(s, st, r);
  if (cast) fireStorylet(s, st, cast, r);
}

export function tickFinanceMonthly(s: GameState, r: Rng): void {
  const b = s.budget;
  if (!b) return;
  const e = s.economy;
  const nominal = (e.gdpGrowth + e.inflation) / 1200;
  for (const k of Object.keys(b.revenue)) b.revenue[k] = (b.revenue[k] ?? 0) * (1 + nominal);
  for (const k of ['socialSecurity', 'health', 'otherSpending']) if (k in b.spending) b.spending[k] = (b.spending[k] ?? 0) * (1 + nominal + 0.0015);

  // The central bank follows a simple rule, unless leaned on.
  const target = clamp(0.25, 9, 2.5 + 1.5 * (e.inflation - e.targetInflation) - 0.5 * (e.unemployment - e.naturalUnemployment) - (b.pressure > 0 ? 0.75 : 0));
  if (Math.abs(target - b.rate) > 0.2) {
    const move = target > b.rate ? 0.25 : -0.25;
    b.rate = Math.round((b.rate + move) * 100) / 100;
    log(s, 'money', `The Federal Reserve ${move > 0 ? 'raises' : 'cuts'} rates a quarter point, to ${b.rate.toFixed(2)}%.`, { tags: ['money', 'fed'] });
  }
  if (b.pressure > 0) b.pressure -= 1;
  e.gdpGrowth -= 0.03 * (b.rate - 3);
  e.inflation -= 0.02 * (b.rate - 3);

  b.effectiveRate += 0.05 * (0.5 * b.rate + 1.6 - b.effectiveRate);
  b.spending.interest = (b.debt * b.effectiveRate) / 100;
  b.debt += deficit(b) / 12;
  e.debtToGdp = clamp(0, 400, (b.debt / e.gdp) * 100);

  b.index = Math.max(500, b.index * (1 + (e.gdpGrowth - e.trendGrowth) / 120 + (3 - b.rate) * 0.002 + r.normal(0.004, 0.03)));
  b.yield10 = Math.round((0.6 * b.rate + 1.8 + e.debtToGdp / 200 + r.normal(0, 0.1)) * 100) / 100;
  b.confidence = clamp(0, 150, 50 + s.stats.approval * 0.3 + e.gdpGrowth * 6 - (e.inflation - 2) * 5 - (e.unemployment - 4) * 4);

  // The ceiling: a warning six months out, a crisis at the wall.
  const monthsLeft = (b.debtLimit - b.debt) / Math.max(1, deficit(b) / 12);
  if (monthsLeft <= 6 && monthsLeft > 5 && !s.flags['finance:ceilingWarned']) {
    s.flags['finance:ceilingWarned'] = true;
    fireFinanceStorylet(s, r, s.meta.role === 'head' ? 'debt-ceiling' : 'debt-ceiling-opp');
  }
  if (b.debt >= b.debtLimit && !b.defaultCrisisId) {
    const c = openCrisis(
      s,
      { kind: 'default', title: 'The United States hits the debt ceiling', severity: 0.9, days: null, daily: { approval: -0.1, stability: -0.08 }, growthHit: 0.8, response: 0.4, checkInEvery: 7, checkInStorylet: 'debt-ceiling-week' },
      null,
      r,
    );
    b.defaultCrisisId = c.id;
    b.index *= 0.88;
    b.debt = b.debtLimit;
  }
}

export function raiseCeiling(s: GameState, by: number): void {
  const b = s.budget;
  if (!b) return;
  b.debtLimit += by;
  delete s.flags['finance:ceilingWarned'];
  if (b.defaultCrisisId) {
    closeCrisis(s, b.defaultCrisisId, 'ended');
    b.defaultCrisisId = null;
  }
  log(s, 'congress', `Congress raises the debt ceiling by $${(by / 1000).toFixed(1)} trillion.`, { tags: ['congress', 'ceiling'] });
}

/** Leaning on the central bank: it works for a while, and leaves a trail. */
export function pressureFed(s: GameState, r: Rng): string {
  const b = s.budget;
  if (!b) return 'There is no central bank to lean on.';
  const chair = Object.values(s.characters).find((c) => c.post === 'Chair of the Federal Reserve' && c.status === 'active');
  const resists = chair ? r.chance(chair.traits.integrity * 0.8) : false;
  if (resists && chair) {
    addStat(s, 'approval', -0.5);
    b.index *= 0.98;
    log(s, 'money', `${chair.name} refuses to be pushed and says so in public. Markets dip on the spat.`, { tags: ['money', 'fed'] });
    return 'resisted';
  }
  b.pressure = 6;
  addFact(s, {
    subjectId: s.meta.playerId,
    kind: 'fedPressure',
    summary: 'private pressure on the Federal Reserve to cut rates',
    severity: 0.45,
    evidence: 0.5,
    knownBy: chair ? [chair.id] : [],
    implicates: [s.meta.playerId],
  });
  log(s, 'money', 'The Federal Reserve becomes noticeably more patient about rate cuts.', { tags: ['money', 'fed'] });
  return 'worked';
}
