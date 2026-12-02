/**
 * Campaigns, money, polls, primaries and election night.
 * Two-party maths: shares are for the two largest parties; a unit's lean is
 * positive toward the more right-wing of the two.
 */
import { addStat } from './effects';
import { reassignCabinet } from './agencies';
import { replaceMember, syncChambers } from './members';
import { blocCrosstabs, nationalBlocSwing, unitBlocSwing } from './electorate';
import { bounceFor, managerOf, mateStateSwing, rememberIncomingDeputy } from './trail';
import { electGovernors } from './governors';
import { deputyPost, holder, presidentId, rotateChamberLeaders } from './succession';
import { log } from './log';
import { clamp, opinion } from './memory';
import { getPack, type CountryPack } from './pack';
import type { Rng } from './rng';
import { daysBetween } from './time';
import type { Campaign, ElectionResult, ElectoralUnit, FundingGroup, GameState, Primary, UnitEffort } from './types';

export const MAJORITY_EV = 270;
/** Share of the player's war chest their campaign staff spend each month in an election year. */
export const CAMPAIGN_STAFF_SHARE = 0.45;
/** Points a sitting president running for re-election gains nationally. */
export const INCUMBENCY = 1.5;
export const TOTAL_DELEGATES = 1000;

/** [right, left] party ids. */
export function twoParties(s: GameState): [string, string] {
  const ps = Object.values(s.parties).sort((a, b) => b.ideology - a.ideology);
  return [ps[0]!.id, ps[1]!.id];
}

export function otherParty(s: GameState, partyId: string): string {
  const [a, b] = twoParties(s);
  return partyId === a ? b : a;
}

export function isElectionYear(s: GameState): boolean {
  return s.meta.date.slice(0, 4) === s.campaign.nextElection.date.slice(0, 4);
}

export function daysToElection(s: GameState): number {
  return daysBetween(s.meta.date, s.campaign.nextElection.date);
}

/** True two-party national share before campaign effects and election-day noise. */
export function nationalShare(s: GameState): Record<string, number> {
  const me = s.meta.playerPartyId;
  const governing = s.meta.role === 'head' || s.meta.role === 'juniorPartner';
  const raw = governing ? 50 + 0.45 * (s.stats.approval - 45) : 50 + 0.6 * (s.stats.approval - 37);
  const blocs = nationalBlocSwing(s) * (me === twoParties(s)[0] ? 1 : -1);
  // A sitting president running again carries the advantages of incumbency.
  const sitting = presidentId(s);
  const incumbency = (party: string) => (sitting && s.campaign.nominees[party] === sitting ? INCUMBENCY : 0);
  const mine = clamp(30, 70, raw + blocs + bounceFor(s, me) + incumbency(me) - incumbency(otherParty(s, me)));
  return { [me]: mine, [otherParty(s, me)]: 100 - mine };
}

export function effortScore(e: UnitEffort | undefined, partyId: string, unit: ElectoralUnit, style?: string): number {
  if (!e) return 0;
  const voters = Math.max(0.2, unit.votes || unit.districtTurnout || 0.3);
  // A data operation stretches ad money; a field organiser makes offices and rallies count for more.
  const ads = style === 'data' ? 1.25 : 1;
  const ground = style === 'field' ? 1.4 : 1;
  return 1.4 * Math.log1p(((e.ads[partyId] ?? 0) * ads) / (voters * 1.2)) + ground * (0.7 * Math.log1p(e.offices[partyId] ?? 0) + 0.5 * Math.log1p(e.rallies[partyId] ?? 0));
}

/** Expected two-party share in a unit (no election-day noise). */
export function unitShare(s: GameState, unit: ElectoralUnit, national = nationalShare(s)): Record<string, number> {
  const [right, left] = twoParties(s);
  const e = s.campaign.effort[unit.id] ?? s.campaign.effort[unit.state];
  const effort = clamp(-6, 6, effortScore(e, right, unit, managerOf(s, right)) - effortScore(e, left, unit, managerOf(s, left)));
  const r = clamp(3, 97, (national[right] ?? 50) + unit.lean + effort + unitBlocSwing(s, unit) + mateStateSwing(s, unit.state));
  return { [right]: r, [left]: 100 - r };
}

export function forecast(s: GameState): { ev: Record<string, number>; leaning: Record<string, string> } {
  const pack = getPack(s.meta.countryId);
  const national = nationalShare(s);
  const ev: Record<string, number> = {};
  const leaning: Record<string, string> = {};
  for (const u of pack.units) {
    const sh = unitShare(s, u, national);
    const w = Object.entries(sh).sort((a, b) => b[1] - a[1])[0]![0];
    ev[w] = (ev[w] ?? 0) + u.ev;
    leaning[u.id] = w;
  }
  return { ev, leaning };
}

// ── Money ──────────────────────────────────────────────────────────

function yearMultiplier(s: GameState): number {
  if (!isElectionYear(s)) return 1;
  return s.campaign.nextElection.kind === 'presidential' ? 3 : 2;
}

function partyRightness(s: GameState, partyId: string): number {
  return partyId === twoParties(s)[0] ? 1 : -1;
}

function leaderOf(s: GameState, partyId: string): string | null {
  const nominee = s.campaign.nominees[partyId];
  if (nominee) return nominee;
  if (partyId === s.meta.playerPartyId) return s.meta.playerId;
  const pack = getPack(s.meta.countryId);
  return pack.people.find((p) => p.leaderOf === partyId)?.id ?? null;
}

export function willingness(s: GameState, g: FundingGroup, partyId: string): number {
  if (g.kind === 'committee') return partyRightness(s, partyId) === Math.sign(g.lean) ? 1 : 0;
  if (g.kind === 'superPac' && g.tycoonId) {
    const leader = leaderOf(s, partyId);
    const t = s.characters[g.tycoonId];
    if (!leader || !t || t.status !== 'active') return 0;
    return clamp(0, 1, 0.15 + opinion(s, t.id, leader));
  }
  const align = g.lean * partyRightness(s, partyId);
  const rel = partyId === s.meta.playerPartyId ? 0.6 * g.relation : 0;
  return clamp(0, 1, 0.35 + 0.5 * align + rel);
}

export function tickFundraisingMonthly(s: GameState, r: Rng): void {
  const c = s.campaign;
  const mult = yearMultiplier(s);
  const national = nationalShare(s);
  for (const p of twoParties(s)) {
    const small = 6 * Math.pow((national[p] ?? 50) / 50, 2) * mult * (p === s.meta.playerPartyId ? 1 + s.powerBases.street / 200 : 1);
    give(c, p, small * (0.9 + r.float() * 0.2));
  }
  for (const g of Object.values(c.groups)) {
    const [right, left] = twoParties(s);
    const wr = willingness(s, g, right);
    const wl = willingness(s, g, left);
    const backing = wr >= wl ? right : left;
    const w = Math.max(wr, wl);
    if (w < 0.25) {
      g.backing = null;
      continue;
    }
    if (g.backing !== backing && isElectionYear(s)) {
      const party = s.parties[backing];
      log(s, 'money', `${g.name} puts its money behind the ${party?.shortName ?? backing}s.`, { tags: ['money', 'endorse'], refs: [g.id] });
    }
    g.backing = backing;
    const amount = g.capacity * w * mult;
    if (g.kind === 'stateNetwork' && g.stateId) {
      // State networks spend directly on the ground in their own state.
      const e = effortFor(c, g.stateId);
      e.ads[backing] = (e.ads[backing] ?? 0) + amount;
      c.spent[backing] = (c.spent[backing] ?? 0) + amount;
    } else {
      give(c, backing, amount);
    }
  }
}

function give(c: Campaign, partyId: string, amount: number): void {
  c.funds[partyId] = (c.funds[partyId] ?? 0) + amount;
  c.raised[partyId] = (c.raised[partyId] ?? 0) + amount;
}

export function effortFor(c: Campaign, unitId: string): UnitEffort {
  return (c.effort[unitId] ??= { ads: {}, offices: {}, rallies: {} });
}

export function spend(c: Campaign, partyId: string, unitId: string, amount: number): void {
  const e = effortFor(c, unitId);
  e.ads[partyId] = (e.ads[partyId] ?? 0) + amount;
  c.funds[partyId] = (c.funds[partyId] ?? 0) - amount;
  c.spent[partyId] = (c.spent[partyId] ?? 0) + amount;
}

/** Spends `amount` across the closest races, weighted by electoral votes. */
export function allocate(s: GameState, partyId: string, amount: number): string[] {
  const pack = getPack(s.meta.countryId);
  const national = nationalShare(s);
  const targets = pack.units
    .map((u) => ({ u, margin: Math.abs((unitShare(s, u, national)[partyId] ?? 50) - 50) }))
    .filter((x) => x.margin < 8)
    .sort((a, b) => a.margin - b.margin)
    .slice(0, 8);
  if (targets.length === 0) return [];
  const weights = targets.map((x) => x.u.ev / (1 + x.margin));
  const total = weights.reduce((a, b) => a + b, 0);
  targets.forEach((x, i) => spend(s.campaign, partyId, x.u.id, (amount * weights[i]!) / total));
  return targets.map((x) => x.u.id);
}

export function tickCampaignMonthly(s: GameState, r: Rng): void {
  const c = s.campaign;
  for (const e of Object.values(c.effort)) {
    for (const k of Object.keys(e.ads)) e.ads[k] = (e.ads[k] ?? 0) * 0.6;
    for (const k of Object.keys(e.rallies)) e.rallies[k] = (e.rallies[k] ?? 0) * 0.5;
  }
  tickFundraisingMonthly(s, r);
  const days = daysToElection(s);
  if (days > 0 && days < 240) {
    // Both campaigns spend their money in the close races. The player's staff
    // spend a little less on their own, leaving room for the player's choices.
    const me = s.meta.playerPartyId;
    for (const p of [otherParty(s, me), me]) {
      const budget = Math.max(0, (c.funds[p] ?? 0) * (p === me ? CAMPAIGN_STAFF_SHARE : 0.6));
      if (budget > 1) allocate(s, p, budget);
    }
  }
}

// ── Polls ──────────────────────────────────────────────────────────

const POLLSTERS: [name: string, bias: number][] = [
  ['Harrow Research', 0],
  ['Meridian/Ledger poll', -1],
  ['Keystone Survey Group', 1.5],
  ['Atlas Opinion', -0.5],
  ['Prairie Insights', 2],
];

export function publishPoll(s: GameState, r: Rng): void {
  const pack = getPack(s.meta.countryId);
  const [right, left] = twoParties(s);
  const [name, bias] = r.pick(POLLSTERS);
  const national = nationalShare(s);
  const nr = clamp(20, 80, (national[right] ?? 50) + bias + r.normal(0, 1.8));
  const states: Record<string, Record<string, number>> = {};
  for (const u of pack.units) {
    const sh = unitShare(s, u, national)[right] ?? 50;
    if (Math.abs(sh - 50) < 7 && u.votes > 0) {
      const v = clamp(5, 95, sh + bias + r.normal(0, 3));
      states[u.id] = { [right]: round1(v), [left]: round1(100 - v) };
    }
  }
  const blocs = Object.fromEntries(Object.entries(blocCrosstabs(s, nr)).map(([k, v]) => [k, round1(clamp(3, 97, v + r.normal(0, 2.5)))]));
  s.campaign.polls.push({ date: s.meta.date, pollster: name, national: { [right]: round1(nr), [left]: round1(100 - nr) }, states, ...(s.electorate ? { blocs } : {}) });
  if (s.campaign.polls.length > 30) s.campaign.polls.splice(0, s.campaign.polls.length - 30);
}

const round1 = (x: number) => Math.round(x * 10) / 10;

// ── Primaries ──────────────────────────────────────────────────────

function partyMood(s: GameState, partyId: string, candidateId: string): number {
  const members = Object.values(s.characters).filter((c) => c.partyId === partyId && c.status === 'active' && c.id !== candidateId);
  if (members.length === 0) return 0;
  return members.reduce((a, c) => a + opinion(s, c.id, candidateId), 0) / members.length;
}

export function candidateStrength(s: GameState, id: string): number {
  const c = s.characters[id];
  if (!c) return 0;
  const party = c.partyId ?? '';
  const mood = partyMood(s, party, id);
  if (id === s.meta.playerId) {
    return Math.max(0.1, 1.4 + 1.6 * mood + s.stats.approval / 60 + (s.campaign.funds[party] ?? 0) / 300);
  }
  return Math.max(0.1, 0.7 + c.traits.ambition * 0.8 + c.traits.competence * 0.6 + 1.2 * mood);
}

export function setupPrimary(s: GameState, pack: CountryPack, partyId: string, challengers: string[]): void {
  const year = Number(s.campaign.nextElection.date.slice(0, 4));
  const candidates = [s.meta.playerId, ...challengers];
  s.campaign.primary = {
    partyId,
    candidates,
    delegates: Object.fromEntries(candidates.map((c) => [c, 0])),
    schedule: pack.primaryCalendar.map((x) => ({ date: `${year}-${x.monthDay}`, label: x.label, share: x.share })),
    next: 0,
    winner: null,
  };
  const names = challengers.map((id) => s.characters[id]?.name).filter(Boolean).join(' and ');
  log(s, 'campaign', `The ${s.parties[partyId]?.shortName ?? partyId} primary is on. You face ${names}.`, { tags: ['campaign', 'primary'], refs: challengers });
}

/** Runs any primary contest due today. Returns 'lost' if the player loses the nomination. */
export function tickPrimary(s: GameState, r: Rng): 'won' | 'lost' | null {
  const p = s.campaign.primary;
  if (!p || p.winner) return null;
  const contest = p.schedule[p.next];
  if (!contest || contest.date !== s.meta.date) return null;
  p.next += 1;
  const live = p.candidates.filter((c) => s.characters[c]?.status === 'active');
  const strengths = live.map((c) => Math.pow(candidateStrength(s, c), 2) * (0.75 + r.float() * 0.5));
  const total = strengths.reduce((a, b) => a + b, 0) || 1;
  const pool = contest.share * TOTAL_DELEGATES;
  const lines: string[] = [];
  live.forEach((c, i) => {
    const share = strengths[i]! / total;
    p.delegates[c] = (p.delegates[c] ?? 0) + pool * share;
    lines.push(`${s.characters[c]!.name} ${Math.round(share * 100)}%`);
  });
  log(s, 'campaign', `${contest.label}: ${lines.join(', ')}.`, { tags: ['campaign', 'primary'] });

  const awarded = p.schedule.slice(0, p.next).reduce((a, x) => a + x.share, 0);
  for (const c of [...p.candidates]) {
    if (c === s.meta.playerId) continue;
    if (awarded > 0.4 && (p.delegates[c] ?? 0) < awarded * TOTAL_DELEGATES * 0.15) {
      p.candidates = p.candidates.filter((x) => x !== c);
      log(s, 'campaign', `${s.characters[c]?.name} suspends their campaign.`, { tags: ['campaign', 'primary'], refs: [c] });
    }
  }
  const leader = Object.entries(p.delegates).sort((a, b) => b[1] - a[1])[0]!;
  if (leader[1] > TOTAL_DELEGATES / 2 || p.next >= p.schedule.length) {
    p.winner = leader[0];
    s.campaign.nominees[p.partyId] = leader[0];
    const won = leader[0] === s.meta.playerId;
    log(s, 'campaign', won ? 'You clinch the nomination.' : `${s.characters[leader[0]]?.name} clinches the nomination. Your campaign is over.`, {
      tags: ['campaign', 'primary', won ? 'won' : 'lost'],
    });
    return won ? 'won' : 'lost';
  }
  return null;
}

/** The AI party's nominee: its leader, or a stronger ambitious figure. */
export function chooseAiNominee(s: GameState, partyId: string): string | null {
  const pack = getPack(s.meta.countryId);
  const leader = pack.people.find((p) => p.leaderOf === partyId)?.id;
  const pool = Object.values(s.characters).filter(
    (c) => c.partyId === partyId && c.status === 'active' && c.id !== s.meta.playerId && (c.id === leader || (c.kind === 'partyFigure' && c.title !== 'Former President') || c.post === 'Vice President'),
  );
  // A sitting head of government runs again if allowed.
  const incumbent = pool.find((c) => c.post === pack.offices.head);
  const since = typeof s.flags['head:since'] === 'string' ? (s.flags['head:since'] as string) : pack.presentDay.termStart;
  const limited = pack.termCapDays !== null && daysBetween(since, s.campaign.nextElection.date) + 75 >= pack.termCapDays;
  if (incumbent && !limited) return incumbent.id;
  // A term-limited President's deputy is the heir apparent.
  const heir = pool.find((c) => c.post === (pack.succession?.[0] ?? 'Vice President'));
  if (heir) return heir.id;
  const best = pool.filter((c) => c.id !== incumbent?.id).sort((a, b) => b.traits.ambition + b.traits.competence - (a.traits.ambition + a.traits.competence))[0];
  return best?.id ?? leader ?? null;
}

// ── Election night ─────────────────────────────────────────────────

export function resolveElection(s: GameState, r: Rng): ElectionResult {
  const pack = getPack(s.meta.countryId);
  const c = s.campaign;
  const [right, left] = twoParties(s);
  const kind = c.nextElection.kind;
  const national = nationalShare(s);
  const swing = r.normal(0, 1.5);
  const shifted = { [right]: (national[right] ?? 50) + swing, [left]: (national[left] ?? 50) - swing };
  const result: ElectionResult = {
    date: s.meta.date,
    kind,
    nominees: { ...c.nominees },
    winner: null,
    ev: { [right]: 0, [left]: 0 },
    popular: { [right]: 0, [left]: 0 },
    units: {},
    houseBefore: { ...(s.legislature.chambers.find((x) => x.id === 'house')?.byParty ?? {}) },
    houseAfter: {},
    senateBefore: { ...(s.legislature.chambers.find((x) => x.id === 'senate')?.byParty ?? {}) },
    senateAfter: {},
  };
  for (const u of pack.units) {
    const base = unitShare(s, u, shifted);
    const rs = clamp(2, 98, (base[right] ?? 50) + r.normal(0, 2.5));
    const share = { [right]: round1(rs), [left]: round1(100 - rs) };
    const winner = rs >= 50 ? right : left;
    const margin = Math.abs(rs - 50) * 2;
    const calledAt = u.close + (margin < 1 ? 5 : margin < 3 ? 2.5 : margin < 7 ? 1 : 0);
    result.units[u.id] = { share, winner, calledAt };
    result.ev[winner] = (result.ev[winner] ?? 0) + u.ev;
    result.popular[right] = (result.popular[right] ?? 0) + (u.votes * rs) / 100;
    result.popular[left] = (result.popular[left] ?? 0) + (u.votes * (100 - rs)) / 100;
  }

  electGovernors(s, r, kind, (st) => result.units[st]?.share[right]);

  const members = s.legislature.members;
  const freshName = () => {
    for (let i = 0; i < 50; i++) {
      const n = `${r.pick(pack.names.first)} ${r.pick(pack.names.last)}`;
      if (!members.some((m) => m.name === n)) return n;
    }
    return `${r.pick(pack.names.first)} ${r.pick(pack.names.last)}`;
  };
  const ideologyOf = (p: string) => s.parties[p]?.ideology ?? 0;

  // House: seats follow the national vote, bent by who lives in each state.
  const stateSwing: Record<string, number> = {};
  for (const u of pack.units) if (u.id === u.state) stateSwing[u.state] = unitBlocSwing(s, u);
  const house = s.legislature.chambers.find((x) => x.id === 'house');
  if (house && members.some((m) => m.chamber === house.id)) {
    for (const m of members.filter((x) => x.chamber === house.id)) {
      let incumbent = true;
      if (r.chance(0.04 + m.seniority * 0.003)) {
        replaceMember(m, m.party, ideologyOf(m.party), freshName(), r);
        incumbent = false;
      }
      const edge = incumbent ? (m.party === right ? 2 : -2) : 0;
      const share = (shifted[right] ?? 50) + m.lean + edge + (stateSwing[m.state] ?? 0) + r.normal(0, 3);
      const winner = share >= 50 ? right : left;
      if (winner !== m.party) replaceMember(m, winner, ideologyOf(winner), freshName(), r);
      else m.seniority += 2;
    }
    syncChambers(s);
    result.houseAfter = { ...house.byParty };
  } else if (house) {
    const rightPop = (result.popular[right] ?? 0) / ((result.popular[right] ?? 0) + (result.popular[left] ?? 1)) * 100;
    const rightSeats = Math.round(clamp(140, 295, house.seats / 2 + (rightPop - 50) * 9 + r.normal(0, 4)));
    house.byParty = { [right]: rightSeats, [left]: house.seats - rightSeats };
    result.houseAfter = { ...house.byParty };
  }

  // Senate: the class that is up.
  const senate = s.legislature.chambers.find((x) => x.id === 'senate');
  const cls = pack.senateClassUp(Number(s.meta.date.slice(0, 4)));
  if (senate && members.some((m) => m.chamber === senate.id)) {
    for (const m of members.filter((x) => x.chamber === senate.id && x.seat === cls)) {
      const winner = result.units[m.state]?.winner ?? m.party;
      if (r.chance(0.05 + m.seniority * 0.002)) replaceMember(m, m.party, ideologyOf(m.party), freshName(), r);
      if (winner !== m.party) replaceMember(m, winner, ideologyOf(winner), freshName(), r);
      else m.seniority += 6;
      c.senate[`${m.state}:${cls}`] = winner;
    }
    syncChambers(s);
    result.senateAfter = { ...senate.byParty };
  } else if (senate) {
    for (const u of pack.units.filter((x) => x.senateClasses.includes(cls) && x.id === x.state)) {
      const key = `${u.state}:${cls}`;
      const held = c.senate[key];
      const winner = result.units[u.id]!.winner;
      if (held && held !== winner) {
        senate.byParty[held] = (senate.byParty[held] ?? 0) - 1;
        senate.byParty[winner] = (senate.byParty[winner] ?? 0) + 1;
      }
      c.senate[key] = winner;
    }
    result.senateAfter = { ...senate.byParty };
  }

  if (kind === 'presidential') {
    const rEV = result.ev[right] ?? 0;
    const lEV = result.ev[left] ?? 0;
    if (rEV !== lEV) result.winner = rEV > lEV ? right : left;
    else result.winner = (house?.byParty[right] ?? 0) > (house?.byParty[left] ?? 0) ? right : left;
  }
  c.results.push(result);
  return result;
}

/** Applies an election's consequences to roles, careers and the calendar. Returns a run-ending reason, if any. */
export function applyElection(s: GameState, result: ElectionResult): string | null {
  const pack = getPack(s.meta.countryId);
  const me = s.meta.playerPartyId;
  const c = s.campaign;
  const [right, left] = twoParties(s);
  const name = (p: string) => s.parties[p]?.shortName ?? p;
  const fmtPop = (p: string) => `${(result.popular[p] ?? 0).toFixed(1)} million`;

  if (result.kind === 'presidential' && result.winner) {
    const nominee = s.characters[result.nominees[result.winner] ?? '']?.name ?? `the ${name(result.winner)} nominee`;
    log(s, 'election', `${nominee} wins the presidency, ${result.ev[result.winner]} electoral votes to ${result.ev[otherParty(s, result.winner)]}. Popular vote: ${name(right)} ${fmtPop(right)}, ${name(left)} ${fmtPop(left)}.`, {
      tags: ['election', 'presidential'],
    });
  } else {
    log(s, 'election', `Midterms: the House is ${result.houseAfter[right]}–${result.houseAfter[left]}, the Senate ${result.senateAfter[right]}–${result.senateAfter[left]}.`, {
      tags: ['election', 'midterm'],
    });
  }

  rotateChamberLeaders(s);

  // The calendar moves on.
  const next = pack.electionCalendar.find((x) => x.date > s.meta.date);
  if (next) c.nextElection = { date: next.date, kind: next.kind };
  if (result.kind === 'presidential') rememberIncomingDeputy(s, result.winner);
  c.effort = {};
  c.runningMates = {};
  c.bounces = [];
  c.debates = [];
  c.debate = null;
  c.managers = {};
  c.primary = null;
  c.nominees = {};
  for (const p of [right, left]) c.funds[p] = (c.funds[p] ?? 0) * 0.3;

  if (result.kind !== 'presidential' || !result.winner) return null;
  const iWon = result.winner === me;
  const myNominee = result.nominees[me] === s.meta.playerId;
  if (s.meta.role === 'head') {
    if (result.nominees[me] !== s.meta.playerId) {
      if (!iWon) s.flags.transferPending = result.winner;
      return null;
    }
    if (!iWon) return 'lostReelection';
    addStat(s, 'politicalCapital', 15);
    addStat(s, 'leadershipSecurity', 15);
    return null;
  }
  if (!myNominee) return null;
  if (!iWon) return 'lostGeneral';
  s.flags.transferPending = me;
  log(s, 'election', `You will be sworn in on ${pack.inauguration.replace('-', ' / ')}.`, { tags: ['election'] });
  return null;
}

function lastNominees(s: GameState): Record<string, string> {
  return s.campaign.results.filter((x) => x.kind === 'presidential').at(-1)?.nominees ?? {};
}

/** On inauguration day, power changes hands if the election said so. */
export function tickInauguration(s: GameState): void {
  const pack = getPack(s.meta.countryId);
  const to = s.flags.transferPending;
  if (typeof to !== 'string' || s.meta.date.slice(5) !== pack.inauguration) return;
  delete s.flags.transferPending;
  for (const p of Object.values(s.parties)) p.inGovernment = p.id === to;
  reassignCabinet(s, to);
  for (const ch of Object.values(s.characters)) {
    if (ch.post === pack.offices.head) {
      ch.post = 'Former President';
      ch.title = 'Former President';
    }
  }
  // The outgoing deputy leaves with the outgoing President when the party changes.
  const dp = deputyPost(s);
  const oldDeputy = dp ? holder(s, dp) : undefined;
  if (oldDeputy && oldDeputy.partyId !== to) {
    oldDeputy.post = null;
    oldDeputy.title = `Former ${dp}`;
  }
  if (to !== s.meta.playerPartyId) {
    const winner = s.characters[lastNominees(s)[to] ?? ''];
    if (winner && winner.status === 'active') {
      winner.post = pack.offices.head;
      winner.title = pack.offices.head;
      s.flags['head:since'] = s.meta.date;
      log(s, 'election', `${winner.name} takes the oath of office.`, { tags: ['election', 'inauguration'], refs: [winner.id] });
    }
  }
  const me = s.characters[s.meta.playerId]!;
  if (to === s.meta.playerPartyId) {
    s.meta.role = 'head';
    s.meta.termStart = s.meta.date;
    me.post = pack.offices.head;
    me.title = pack.offices.head;
    s.stats.approval = Math.max(s.stats.approval, 52);
    log(s, 'election', `You take the oath of office on the steps of the Capitol.`, { tags: ['election', 'inauguration'] });
  }
}

export function initCampaign(s: GameState, pack: CountryPack): Campaign {
  const [right, left] = twoParties(s);
  const senate: Record<string, string> = {};
  for (const u of pack.units) {
    if (u.id !== u.state) continue;
    for (const cls of u.senateClasses) senate[`${u.state}:${cls}`] = u.lean >= 0 ? right : left;
  }
  for (const m of s.legislature.members) if (m.chamber === pack.congress.filibusterChamber) senate[`${m.state}:${m.seat}`] = m.party;
  const next = pack.electionCalendar.find((x) => x.date > s.meta.date) ?? pack.electionCalendar[0]!;
  return {
    funds: { [right]: 35, [left]: 30 },
    raised: { [right]: 0, [left]: 0 },
    spent: { [right]: 0, [left]: 0 },
    groups: Object.fromEntries(pack.groups.map((g) => [g.id, { ...g, relation: 0, backing: null }])),
    effort: {},
    nominees: {},
    primary: null,
    polls: [],
    results: [],
    nextElection: { date: next.date, kind: next.kind },
    senate,
    runningMates: {},
    bounces: [],
    debate: null,
    debates: [],
    managers: {},
  };
}
