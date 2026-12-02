/**
 * Spending programmes: border barriers, munitions lines, shipyards, grids,
 * fabs, relief checks. Money goes out month by month and something exists
 * at the end, unless the courts freeze it, costs overrun, or you cancel it.
 *
 * How it is paid for is the political decision:
 *   congress   an appropriation: both chambers vote; it is borrowed, so the
 *              Treasury balance is untouched but the debt grows.
 *   treasury   the balance on hand: no vote, but only for modest sums.
 *   emergency  reprogrammed money under emergency or war powers: no vote,
 *              any size, drawn from the balance, and open to court challenge
 *              unless a war is on.
 */
import { addStat, applyEffects } from './effects';
import { creditParty, nudgeRecord } from './electorate';
import { effortFor } from './elections';
import { addFact } from './facts';
import { newId } from './ids';
import { log } from './log';
import { memberTally } from './members';
import { clamp } from './memory';
import { getPack, type ProgrammeDef } from './pack';
import type { Rng } from './rng';
import type { BillState, FundingRoute, GameState, Programme } from './types';
import { FILIBUSTER_OFF } from './congress';

export const PROGRAMMES = {
  /** Largest programme the Treasury balance can pay for without Congress. */
  treasuryLimit: 60,
  overrunChance: 0.06,
  challengeChance: 0.45,
} as const;

export function programmeDef(s: GameState, defId: string): ProgrammeDef | undefined {
  return getPack(s.meta.countryId).programmes?.find((p) => p.id === defId);
}

export function atWar(s: GameState): boolean {
  return Object.values(s.wars ?? {}).some((w) => w.outcome === null);
}

export function activeProgramme(s: GameState, defId: string): Programme | undefined {
  return Object.values(s.programmes ?? {}).find((p) => p.defId === defId && (p.status === 'building' || p.status === 'complete'));
}

/** Why a route is closed for a programme, or null if it is open. */
export function routeBlocked(s: GameState, def: ProgrammeDef, route: FundingRoute): string | null {
  if (def.requires === 'war' && !atWar(s) && s.regime.type !== 'emergency') return 'Only in wartime or under a state of emergency.';
  if (route === 'treasury') {
    if (def.cost > PROGRAMMES.treasuryLimit) return `Over $${PROGRAMMES.treasuryLimit}bn: Congress must appropriate it, or you need emergency powers.`;
    if (s.stats.treasury < def.cost / Math.max(1, def.months)) return 'The Treasury balance cannot cover the first payment.';
  }
  if (route === 'emergency') {
    const war = atWar(s);
    if (s.regime.type !== 'emergency' && !war) return 'Only under a state of emergency or in wartime.';
    if (def.category !== 'border' && def.category !== 'defense' && def.category !== 'energy') return 'Emergency powers cover the border, defence and energy, nothing else.';
  }
  if (route === 'congress' && s.regime.type === 'dictatorship') return 'Congress no longer sits.';
  return null;
}

/** An appropriations vote in both chambers. Returns the counts. */
export function appropriationVote(s: GameState, def: ProgrammeDef, r: Rng | null): { passed: boolean; tallies: { chamber: string; yes: number; needed: number }[] } {
  const pack = getPack(s.meta.countryId);
  const fake: BillState = { id: 'approp', billId: def.id, sponsorParty: s.meta.playerPartyId, stage: 'house', introducedDay: s.meta.day, nextVoteDay: s.meta.day, whip: 0, deals: 0, memberWhip: [], memberDeals: [], votes: [], enactedDay: null };
  const tallies: { chamber: string; yes: number; needed: number }[] = [];
  let passed = true;
  for (const ch of s.legislature.chambers) {
    const filibuster = ch.id === pack.congress.filibusterChamber && !s.flags[FILIBUSTER_OFF];
    const needed = filibuster ? pack.congress.cloture : Math.floor(ch.seats / 2) + 1;
    let yes: number;
    if (s.legislature.members.some((m) => m.chamber === ch.id)) yes = memberTally(s, fake, { ideology: def.ideology }, ch, r).yes;
    else yes = ch.byParty[s.meta.playerPartyId] ?? 0;
    tallies.push({ chamber: ch.id, yes, needed });
    passed &&= yes >= needed;
  }
  return { passed, tallies };
}

/** Starts a programme. Returns an error message, or null. */
export function launchProgramme(s: GameState, defId: string, route: FundingRoute, r: Rng): string | null {
  const def = programmeDef(s, defId);
  if (!def) return 'No such programme.';
  if (activeProgramme(s, defId)) return 'That programme is already under way or built.';
  const blocked = routeBlocked(s, def, route);
  if (blocked) return blocked;
  if (route === 'congress') {
    const v = appropriationVote(s, def, r);
    const text = v.tallies.map((t) => `${s.legislature.chambers.find((c) => c.id === t.chamber)?.name ?? t.chamber} ${t.yes} (${t.needed} needed)`).join(', ');
    if (!v.passed) {
      log(s, 'money', `Congress refuses to fund the ${def.title}: ${text}.`, { tags: ['money', 'programme', 'failed'] });
      addStat(s, 'politicalCapital', -3);
      return null;
    }
    log(s, 'money', `Congress appropriates $${def.cost}bn for the ${def.title}: ${text}.`, { tags: ['money', 'programme', 'appropriated'] });
  }
  const p: Programme = {
    id: newId(s, 'programme'),
    defId,
    status: 'building',
    funding: route,
    startedDay: s.meta.day,
    months: def.months,
    monthsDone: 0,
    cost: def.cost,
    spent: 0,
    overruns: 0,
    challengeDay: null,
  };
  s.programmes[p.id] = p;
  if (route === 'emergency') {
    addFact(s, {
      subjectId: s.meta.playerId,
      kind: 'reprogramming',
      summary: `the $${def.cost}bn moved without Congress for the ${def.title}`,
      severity: 0.3,
      evidence: 1,
      knownBy: [],
      implicates: [s.meta.playerId],
    }).public = true;
    addStat(s, 'approval', -0.5);
    if (!atWar(s) && r.chance((s.regime.judicialIndependence / 100) * PROGRAMMES.challengeChance)) p.challengeDay = s.meta.day + r.int(30, 120);
    log(s, 'money', `You order $${def.cost}bn reprogrammed to the ${def.title} under emergency powers. Your opponents in Congress call it theft; the lawyers start drafting.`, { tags: ['money', 'programme', 'emergency'] });
  } else if (route === 'treasury') {
    log(s, 'money', `The ${def.title} starts, paid from the Treasury balance: $${def.cost}bn over ${def.months} months.`, { tags: ['money', 'programme'] });
  }
  if (def.stimulus) {
    s.economy.pipeline.push({ label: def.title, growth: def.stimulus.growth, inflation: def.stimulus.inflation, deficit: 0, lagDays: 30, durationDays: def.months * 30, startDay: s.meta.day });
  }
  // Announcing it earns some credit now; the rest comes when it is built.
  creditParty(s, s.meta.playerPartyId, halve(def.issues), halve(def.blocs));
  return null;
}

function halve(x: Record<string, number> | undefined): Record<string, number> | undefined {
  return x ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v / 2])) : undefined;
}

export function cancelProgramme(s: GameState, id: string): string | null {
  const p = s.programmes[id];
  if (!p || p.status !== 'building') return 'Nothing to cancel.';
  const def = programmeDef(s, p.defId);
  p.status = 'cancelled';
  addStat(s, 'approval', -0.5);
  if (def?.blocs) creditParty(s, s.meta.playerPartyId, undefined, Object.fromEntries(Object.entries(def.blocs).map(([k, v]) => [k, -v / 2])));
  log(s, 'money', `You cancel the ${def?.title ?? 'programme'} with $${p.spent.toFixed(0)}bn already spent. The half-built sites are fenced off.`, { tags: ['money', 'programme', 'cancelled'] });
  return null;
}

function complete(s: GameState, p: Programme, def: ProgrammeDef, r: Rng): void {
  p.status = 'complete';
  const d = s.defense;
  for (const [k, v] of Object.entries(def.defense ?? {})) d[k as keyof typeof d] = clamp(0, 100, d[k as keyof typeof d] + (v ?? 0));
  if (def.lasting) {
    s.economy.pipeline.push({ label: def.title, growth: def.lasting.growth, inflation: def.lasting.inflation, deficit: 0, lagDays: 0, durationDays: def.lasting.years * 365, startDay: s.meta.day });
  }
  if (def.upkeep && s.budget) {
    const line = def.category === 'defense' || def.category === 'border' ? 'defense' : 'discretionary';
    s.budget.spending[line] = (s.budget.spending[line] ?? 0) + def.upkeep;
  }
  creditParty(s, s.meta.playerPartyId, halve(def.issues), halve(def.blocs));
  for (const st of def.states ?? []) {
    const e = effortFor(s.campaign, st);
    e.offices[s.meta.playerPartyId] = (e.offices[s.meta.playerPartyId] ?? 0) + 1;
  }
  if (def.effects) applyEffects(s, def.effects, { r, cast: {} });
  log(s, 'money', `The ${def.title} is finished${p.overruns ? `, ${p.overruns === 1 ? 'one overrun' : `${p.overruns} overruns`} later` : ' on budget'}: $${p.spent.toFixed(0)}bn.`, { tags: ['money', 'programme', 'complete'] });
}

/** Monthly: pay the next instalment, check for overruns and court rulings, finish what is done. */
export function tickProgrammesMonthly(s: GameState, r: Rng): void {
  for (const p of Object.values(s.programmes ?? {})) {
    if (p.status !== 'building') continue;
    const def = programmeDef(s, p.defId);
    if (!def) continue;
    if (p.challengeDay !== null && s.meta.day >= p.challengeDay) {
      p.challengeDay = null;
      p.status = 'frozen';
      addStat(s, 'leadershipSecurity', -2);
      log(s, 'court', `A federal judge freezes the money reprogrammed for the ${def.title}. Work stops with $${p.spent.toFixed(0)}bn spent.`, { tags: ['court', 'programme', 'frozen'] });
      continue;
    }
    const instalment = (p.cost - p.spent) / Math.max(1, p.months - p.monthsDone);
    if (p.funding === 'congress') {
      if (s.budget) s.budget.debt += instalment;
    } else {
      if (s.stats.treasury < instalment) {
        log(s, 'money', `The ${def.title} stalls this month: the Treasury balance cannot cover the $${instalment.toFixed(0)}bn instalment.`, { tags: ['money', 'programme', 'stalled'] });
        continue;
      }
      addStat(s, 'treasury', -instalment);
    }
    p.spent += instalment;
    p.monthsDone += 1;
    if (p.monthsDone < p.months && p.months >= 6 && r.chance(PROGRAMMES.overrunChance)) {
      const extra = Math.round(p.cost * 0.15);
      p.cost += extra;
      p.months += 2;
      p.overruns += 1;
      log(s, 'money', `The ${def.title} overruns: another $${extra}bn and two more months.`, { tags: ['money', 'programme', 'overrun'] });
    }
    if (p.monthsDone >= p.months) complete(s, p, def, r);
  }
}

/** Monthly: forces and border capacity drift toward what the budget sustains. */
export function tickDefenseMonthly(s: GameState): void {
  const d = s.defense;
  if (!d) return;
  const base = getPack(s.meta.countryId).budget?.spending.defense ?? 850;
  const funded = s.budget ? (s.budget.spending.defense ?? base) / base : 1;
  const readinessTarget = clamp(20, 95, 60 * funded);
  d.readiness = clamp(0, 100, d.readiness + 0.05 * (readinessTarget - d.readiness));
  if (!atWar(s)) d.munitions = clamp(0, 100, d.munitions + 0.6 * funded);
  d.border = clamp(0, 100, d.border - 0.15);
  // A border that holds, or does not, shows up in who the country trusts on immigration.
  const gov = Object.values(s.parties).find((p) => p.inGovernment)?.id;
  if (gov) nudgeRecord(s, 'immigration', gov, (d.border - 50) / 2500);
}
