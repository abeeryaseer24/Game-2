/**
 * One day of the world, in a fixed order, and the Next Day / Skip Week /
 * Skip Month driver that stops when something needs the player.
 */
import { checkPromises } from './actions/people';
import { tickBusinessMonthly } from './business';
import { tickCongress } from './congress';
import { tickWorldMonthly } from './diplomacy';
import { tickCourtMonthly } from './agencies';
import { tickFinanceMonthly } from './finance';
import { castRoles, findStorylet as findSt, fireStorylet } from './storylets';
import { recordDay } from './legacy';
import { rollHazards, tickCrises } from './crises';
import { tickFiscal } from './fiscal';
import { runElectionDay } from './electionDay';
import { daysToElection, publishPoll, tickCampaignMonthly } from './elections';
import { aiDaily, reviewGoals, tickLeadershipMonthly } from './ai';
import { tickEconomyMonthly, tickOpinionMonthly } from './economy';
import { rollLeaks } from './facts';
import { log } from './log';
import { pruneMemory } from './memory';
import { getPack } from './pack';
import { fireQueue } from './queue';
import { rng, type Rng } from './rng';
import { partyRulesSuspended, termLimitsApply, tickRegimeMonthly } from './regime';
import { tickScandals } from './scandals';
import { tickElectorateMonthly } from './electorate';
import { tickRemovals } from './removal';
import { tickEmergency } from './emergency';
import { tickDefenseMonthly, tickProgrammesMonthly } from './programmes';
import { tickWars } from './war';
import { tickTrail } from './trail';
import { tickGovernorsMonthly } from './governors';
import { tickMetricsMonthly } from './metrics';
import { tickAlliancesMonthly } from './intel';
import { tickPersonalMonthly } from './personal';
import { daysToMonday, daysToNextMonth } from './agenda';
import { tickSuccessionMonthly } from './succession';
import { expirePending, rollStorylets, type Storylet } from './storylets';
import { dayToIso, daysBetween, isFirstOfMonth, isMonday } from './time';
import type { GameState, LogEntry } from './types';

export const AP_PER_WEEK = 10;
export const SPAN_DAYS = { day: 1, week: 7, month: 30 } as const;
export type Span = keyof typeof SPAN_DAYS;

/** How far a skip goes from a date: one day, to next Monday, or to the first of next month. */
export function spanDays(span: Span, iso: string): number {
  return span === 'day' ? 1 : span === 'week' ? daysToMonday(iso) : daysToNextMonth(iso);
}

export interface Interrupt {
  kind: 'decision' | 'scandal' | 'election' | 'impeachment' | 'ended' | 'monthlyReport';
  refId: string | null;
  text: string;
}

const STOPPING: ReadonlySet<Interrupt['kind']> = new Set(['decision', 'scandal', 'election', 'impeachment', 'ended']);

export function checkEnd(s: GameState): string | null {
  if (s.stats.leadershipSecurity <= 0 && !partyRulesSuspended(s)) return 'removedByParty';
  const pack = getPack(s.meta.countryId);
  if (s.meta.role === 'head' && pack.termCapDays !== null && termLimitsApply(s) && s.meta.termStart) {
    if (daysBetween(s.meta.termStart, s.meta.date) >= pack.termCapDays) return 'termLimit';
  }
  return null;
}

function touchesPlayer(s: GameState, subjectId: string): boolean {
  if (subjectId === s.meta.playerId) return true;
  const c = s.characters[subjectId];
  return c !== undefined && c.partyId !== null && c.partyId === s.meta.playerPartyId;
}

export function advanceDay(s: GameState, r: Rng, library: readonly Storylet[]): Interrupt[] {
  const interrupts: Interrupt[] = [];
  const scandalsBefore = new Set(Object.keys(s.scandals));
  const pendingBefore = new Set(s.pending.map((p) => p.id));

  s.meta.day += 1;
  s.meta.date = dayToIso(s.meta.startDate, s.meta.day);

  recordDay(s, isFirstOfMonth(s.meta.date));
  if (isFirstOfMonth(s.meta.date)) {
    tickEconomyMonthly(s, r);
    tickOpinionMonthly(s, r);
    tickElectorateMonthly(s);
    tickBusinessMonthly(s, r);
    tickCampaignMonthly(s, r);
    tickWorldMonthly(s, r);
    tickFinanceMonthly(s, r);
    tickProgrammesMonthly(s, r);
    tickDefenseMonthly(s);
    tickMetricsMonthly(s);
    tickGovernorsMonthly(s, r);
    tickAlliancesMonthly(s, r);
    tickPersonalMonthly(s, r);
    tickCourtMonthly(s, r);
    tickSuccessionMonthly(s, r);
    if (s.meta.date.slice(5) === '04-01' && s.budget) fireBudget(s, r);
    const fell = tickRegimeMonthly(s, r);
    if (fell) s.meta.ended = { reason: fell, day: s.meta.day };
    tickLeadershipMonthly(s);
    for (const c of Object.values(s.characters)) pruneMemory(c, s.meta.day);
    reviewGoals(s);
    interrupts.push({ kind: 'monthlyReport', refId: null, text: `Monthly figures for ${s.meta.date.slice(0, 7)}.` });
  }

  if (isMonday(s.meta.date) && daysToElection(s) < 400) publishPoll(s, r);
  const electionEnd = runElectionDay(s, r, interrupts);
  tickTrail(s, r, interrupts);
  if (electionEnd && !s.meta.ended) s.meta.ended = { reason: electionEnd, day: s.meta.day };

  tickEmergency(s, r, isFirstOfMonth(s.meta.date));
  tickWars(s, r, isMonday(s.meta.date), isFirstOfMonth(s.meta.date));
  tickFiscal(s, r);
  tickCongress(s, r);
  tickCrises(s, r);
  rollHazards(s, r);
  checkPromises(s);
  aiDaily(s, r);
  rollLeaks(s, r);
  tickScandals(s, r);
  const removed = tickRemovals(s, r, interrupts);
  if (removed && !s.meta.ended) s.meta.ended = { reason: removed, day: s.meta.day };
  fireQueue(s, r, library);
  expirePending(s, r, library);
  rollStorylets(s, r, library);

  for (const sc of Object.values(s.scandals)) {
    if (!scandalsBefore.has(sc.id) && touchesPlayer(s, sc.subjectId)) {
      interrupts.push({ kind: 'scandal', refId: sc.id, text: `Story breaks: ${sc.title}` });
    }
  }
  for (const p of s.pending) {
    if (!pendingBefore.has(p.id) && p.interrupt) interrupts.push({ kind: 'decision', refId: p.id, text: p.title });
  }

  const ended = s.meta.ended?.reason ?? checkEnd(s);
  if (ended) {
    s.meta.ended = { reason: ended, day: s.meta.day };
    log(s, 'ended', `The run ends: ${ended}.`, { tags: ['ended', ended] });
    interrupts.push({ kind: 'ended', refId: null, text: ended });
  }
  return interrupts;
}

export interface AdvanceResult {
  state: GameState;
  log: LogEntry[];
  daysAdvanced: number;
  stoppedBy: Interrupt['kind'] | 'pendingDecision' | null;
  interrupts: Interrupt[];
}

/** Entries appended since `marker`, the last entry before the change (undefined if history was empty). */
export function newEntries(after: GameState, marker: LogEntry | undefined): LogEntry[] {
  if (!marker) return after.history.slice();
  const i = after.history.lastIndexOf(marker);
  return i >= 0 ? after.history.slice(i + 1) : after.history.slice();
}

export function advance(state: GameState, span: Span): AdvanceResult {
  if (state.meta.ended) return { state, log: [], daysAdvanced: 0, stoppedBy: 'ended', interrupts: [] };
  if (state.pending.some((p) => p.interrupt) || state.campaign.debate) {
    return { state, log: [], daysAdvanced: 0, stoppedBy: 'pendingDecision', interrupts: [] };
  }
  const s = structuredClone(state);
  const marker = s.history.at(-1);
  const r = rng(s.meta.rng);
  const library = getPack(s.meta.countryId).storylets;
  const all: Interrupt[] = [];
  let days = 0;
  let stoppedBy: AdvanceResult['stoppedBy'] = null;
  const target = spanDays(span, s.meta.date);
  while (days < target) {
    const ints = advanceDay(s, r, library);
    days += 1;
    all.push(...ints);
    const stop = ints.find((i) => i.kind === 'ended') ?? ints.find((i) => STOPPING.has(i.kind));
    if (stop) {
      stoppedBy = stop.kind;
      break;
    }
  }
  return { state: s, log: newEntries(s, marker), daysAdvanced: days, stoppedBy, interrupts: all };
}

/** Every spring the budget fight begins. */
function fireBudget(s: GameState, r: Rng): void {
  const st = findSt(getPack(s.meta.countryId).storylets, s.meta.role === 'head' ? 'budget-proposal' : 'budget-counter');
  if (!st) return;
  const cast = castRoles(s, st, r);
  if (cast) fireStorylet(s, st, cast, r);
}
