/**
 * Emergency powers have an end. A declaration runs for ninety days and
 * lapses unless extended; Congress can vote to terminate it (the President
 * can veto, two-thirds overrides); the courts can strike it down; the
 * President can lift it. Every road out of ordinary rule has a road back:
 * a dictator can restore the constitution, a junta hands power back in time,
 * and suspended elections are actually skipped while suspended.
 */
import { addStat } from './effects';
import { governingParty } from './congress';
import { otherParty, twoParties } from './elections';
import { bump, L } from './legacy';
import { log } from './log';
import { memberTally } from './members';
import { clamp } from './memory';
import { setRegime } from './regime';
import type { Rng } from './rng';
import type { BillState, GameState } from './types';

export const EMERGENCY = {
  termDays: 90,
  maxExtensions: 4,
  /** Monthly chance the courts strike a declaration down, at full judicial independence. */
  courtChance: 0.06,
  juntaMonthlyHandback: 1 / 24,
} as const;

export function inEmergency(s: GameState): boolean {
  return s.regime.type === 'emergency';
}

export function emergencyDaysLeft(s: GameState): number | null {
  if (!inEmergency(s) || s.regime.until == null) return null;
  return Math.max(0, s.regime.until - s.meta.day);
}

export function extensionCost(s: GameState): number {
  return 8 + 6 * (s.regime.extensions ?? 0);
}

export function declareEmergency(s: GameState): void {
  const before = s.regime.pressFreedom;
  setRegime(s, 'emergency');
  s.regime.until = s.meta.day + EMERGENCY.termDays;
  s.regime.extensions = 0;
  s.regime.pressBefore = before;
  s.regime.pressFreedom = clamp(0, 100, s.regime.pressFreedom - 30);
  addStat(s, 'stability', 10);
  s.powerBases.foreign = clamp(0, 100, s.powerBases.foreign - 15);
  s.powerBases.elites = clamp(0, 100, s.powerBases.elites - 8);
  log(s, 'regime', `The proclamation runs ${EMERGENCY.termDays} days. It lapses unless you extend it, and Congress or the courts can end it sooner.`, { tags: ['regime', 'emergency'] });
}

export function extendEmergency(s: GameState): void {
  s.regime.extensions = (s.regime.extensions ?? 0) + 1;
  s.regime.until = Math.max(s.regime.until ?? s.meta.day, s.meta.day) + EMERGENCY.termDays;
  addStat(s, 'approval', -1.5);
  s.powerBases.foreign = clamp(0, 100, s.powerBases.foreign - 5);
  s.powerBases.elites = clamp(0, 100, s.powerBases.elites - 4);
  log(s, 'regime', `You extend the state of emergency another ${EMERGENCY.termDays} days. It is the ${ordinal(s.regime.extensions)} extension.`, { tags: ['regime', 'emergency', 'extended'] });
}

const ordinal = (n: number) => ['first', 'second', 'third', 'fourth', 'fifth'][n - 1] ?? `${n}th`;

/** Ordinary rule comes back. `how` explains why, for the record. */
export function endEmergency(s: GameState, how: 'lifted' | 'expired' | 'terminated' | 'struck'): void {
  if (!inEmergency(s)) return;
  const restoredPress = Math.min(s.regime.pressBefore ?? 85, s.regime.pressFreedom + 20);
  setRegime(s, 'democracy');
  s.regime.pressFreedom = restoredPress;
  s.regime.until = null;
  const text = {
    lifted: 'You lift the state of emergency. The special powers lapse at midnight.',
    expired: 'The state of emergency expires without renewal. The special powers lapse at midnight.',
    terminated: 'Congress terminates the national emergency over your veto.',
    struck: 'A federal appeals court strikes down the emergency declaration. The special powers are void.',
  }[how];
  log(s, 'regime', text, { tags: ['regime', 'emergency', how] });
  if (how === 'lifted') {
    addStat(s, 'approval', 1);
    s.powerBases.foreign = clamp(0, 100, s.powerBases.foreign + 8);
  } else if (how === 'terminated' || how === 'struck') {
    addStat(s, 'approval', -2);
    addStat(s, 'leadershipSecurity', -4);
    addStat(s, 'politicalCapital', -5);
  }
}

/** A dictator, or a revolutionary government, hands power back to the constitution. */
export function restoreConstitution(s: GameState): void {
  setRegime(s, 'democracy');
  s.regime.until = null;
  s.regime.judicialIndependence = clamp(0, 100, s.regime.judicialIndependence + 25);
  s.regime.pressFreedom = clamp(0, 100, s.regime.pressFreedom + 25);
  s.powerBases.foreign = clamp(0, 100, s.powerBases.foreign + 20);
  s.stats.leadershipSecurity = Math.min(s.stats.leadershipSecurity, 55);
  addStat(s, 'stability', -6);
  s.flags['legacy:restored'] = true;
  log(s, 'regime', 'You sign the order restoring the constitution. Elections will be held on the old calendar, and you will have to win them.', { tags: ['regime', 'restored'] });
}

/** A vote to terminate the emergency: majorities in both chambers send it to the President, two-thirds override. */
function terminationVote(s: GameState, r: Rng): 'none' | 'vetoed' | 'terminated' {
  const gov = governingParty(s);
  if (!gov) return 'none';
  const opp = otherParty(s, gov);
  const oppIsRight = opp === twoParties(s)[0];
  const fake: BillState = { id: 'nea', billId: 'nea', sponsorParty: opp, stage: 'house', introducedDay: s.meta.day, nextVoteDay: s.meta.day, whip: 0, deals: 0, memberWhip: [], memberDeals: [], votes: [], enactedDay: null };
  // The longer it runs, the more of the President's own party wants it over.
  const drag = 0.15 * (s.regime.extensions ?? 0) + (s.stats.approval < 40 ? 0.15 : 0);
  const def = { ideology: (oppIsRight ? 0.1 : -0.1) * (1 - drag) };
  let majority = true;
  let override = true;
  for (const ch of s.legislature.chambers) {
    if (!s.legislature.members.some((m) => m.chamber === ch.id)) {
      const yes = (ch.byParty[opp] ?? 0) + Math.round((ch.byParty[gov] ?? 0) * drag);
      majority &&= yes > ch.seats / 2;
      override &&= yes >= Math.ceil((ch.seats * 2) / 3);
      continue;
    }
    const t = memberTally(s, fake, def, ch, r);
    const yes = t.yes + Math.round(drag * (ch.byParty[gov] ?? 0) * 0.5);
    majority &&= yes > ch.seats / 2;
    override &&= yes >= Math.ceil((ch.seats * 2) / 3);
  }
  if (override) return 'terminated';
  return majority ? 'vetoed' : 'none';
}

/** Daily bookkeeping and monthly challenges. */
export function tickEmergency(s: GameState, r: Rng, firstOfMonth: boolean): void {
  if (s.regime.type === 'emergency' || s.regime.type === 'dictatorship') bump(s, L.emergencyDays, 1);
  if (inEmergency(s)) {
    if (s.regime.until == null) s.regime.until = s.meta.day + EMERGENCY.termDays;
    if (s.meta.day >= s.regime.until) {
      endEmergency(s, 'expired');
      return;
    }
    if (!firstOfMonth) return;
    if (r.chance((s.regime.judicialIndependence / 100) * EMERGENCY.courtChance * (1 + (s.regime.extensions ?? 0)))) {
      endEmergency(s, 'struck');
      return;
    }
    const outcome = terminationVote(s, r);
    if (outcome === 'terminated') endEmergency(s, 'terminated');
    else if (outcome === 'vetoed') {
      addStat(s, 'approval', -1);
      s.powerBases.foreign = clamp(0, 100, s.powerBases.foreign - 2);
      log(s, 'regime', 'Congress passes a resolution ending the national emergency. The President vetoes it, and the override falls short.', { tags: ['regime', 'emergency', 'veto'] });
    }
    return;
  }
  // A junta that removed every party hands power back eventually.
  if (firstOfMonth && s.regime.type === 'junta' && s.meta.role !== 'head' && r.chance(EMERGENCY.juntaMonthlyHandback)) {
    const prev = s.flags['junta:previousGov'];
    setRegime(s, 'democracy');
    const back = typeof prev === 'string' && s.parties[prev] ? prev : otherParty(s, s.meta.playerPartyId);
    for (const p of Object.values(s.parties)) p.inGovernment = p.id === back;
    s.regime.pressFreedom = clamp(0, 100, s.regime.pressFreedom + 20);
    log(s, 'regime', 'Under pressure from allies and the street, the generals return to barracks. Civilian government resumes and the election calendar stands.', { tags: ['regime', 'junta', 'handback'] });
  }
  // Revolutionary governments that never hold elections bleed legitimacy.
  if (firstOfMonth && (s.regime.type === 'revolutionary' || s.regime.type === 'dictatorship') && s.meta.role === 'head') {
    const months = (s.meta.day - s.regime.since) / 30;
    if (months > 18) addStat(s, 'stability', -0.6);
  }
}
