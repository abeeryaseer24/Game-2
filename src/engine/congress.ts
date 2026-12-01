/**
 * The legislature: bills move House → Senate → President. Each party votes
 * by faction bloc; whip pressure, deals, party loyalty and faction mood move
 * the count. Senate rules (filibuster) and vetoes come from the pack.
 */
import { addStat, applyEffects } from './effects';
import { otherParty, twoParties } from './elections';
import { newId } from './ids';
import { memberTally } from './members';
import { scheduleItem } from './queue';
import { bump, L } from './legacy';
import { log } from './log';
import { clamp, opinion } from './memory';
import { getPack, type BillDef } from './pack';
import type { Rng } from './rng';
import { presidentId } from './succession';
import { creditParty } from './electorate';
import type { BillState, Chamber, GameState, VoteRecord } from './types';

export const VOTE_DELAY_DAYS = 14;
export const FILIBUSTER_OFF = 'congress:noFilibuster';

export function billDef(s: GameState, billId: string): BillDef | undefined {
  return getPack(s.meta.countryId).bills.find((b) => b.id === billId);
}

export function governingParty(s: GameState): string | null {
  return Object.values(s.parties).find((p) => p.inGovernment)?.id ?? null;
}

export function activeBill(s: GameState, billId: string): BillState | undefined {
  return Object.values(s.bills).find((b) => b.billId === billId && (b.stage === 'house' || b.stage === 'senate' || b.stage === 'president'));
}

export function isLaw(s: GameState, billId: string): boolean {
  return Object.values(s.bills).some((b) => b.billId === billId && b.stage === 'law');
}

export function introduce(s: GameState, billId: string, sponsorParty: string): BillState {
  const b: BillState = {
    id: newId(s, 'bill'),
    billId,
    sponsorParty,
    stage: 'house',
    introducedDay: s.meta.day,
    nextVoteDay: s.meta.day + VOTE_DELAY_DAYS,
    whip: 0,
    deals: 0,
    memberWhip: [],
    memberDeals: [],
    votes: [],
    enactedDay: null,
  };
  s.bills[b.id] = b;
  const def = billDef(s, billId);
  log(s, 'congress', `The ${def?.title ?? billId} is introduced in the House. A vote is expected in two weeks.`, { tags: ['congress', 'bill'], refs: [b.id] });
  return b;
}

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

/** Fraction of a faction voting yes. */
export function factionYes(s: GameState, b: BillState, def: BillDef, partyId: string, factionIdeology: number, factionMood: number): number {
  const alignment = 1 - Math.abs(def.ideology - factionIdeology) / 2;
  const own = partyId === b.sponsorParty;
  let x = 7 * (alignment - 0.62) + (own ? 1.2 : -1.2);
  if (partyId === s.meta.playerPartyId) x += 0.35 * b.whip + 1.2 * factionMood;
  else x += 0.45 * b.deals;
  return sigmoid(x);
}

export function tally(s: GameState, b: BillState, def: BillDef, chamber: Chamber, r: Rng | null): VoteRecord {
  if (s.legislature.members.some((m) => m.chamber === chamber.id)) return finishVote(s, b, chamber, memberTally(s, b, def, chamber, r));
  const byParty: Record<string, [number, number]> = {};
  let yes = 0;
  for (const [partyId, seats] of Object.entries(chamber.byParty)) {
    const factions = Object.values(s.factions).filter((f) => f.partyId === partyId);
    const total = factions.reduce((a, f) => a + f.strength, 0) || 1;
    let py = 0;
    if (factions.length === 0) py = Math.round(seats * factionYes(s, b, def, partyId, s.parties[partyId]?.ideology ?? 0, 0));
    for (const f of factions) {
      const n = Math.round((seats * f.strength) / total);
      const p = factionYes(s, b, def, partyId, f.ideology, f.mood);
      const jitter = r ? r.normal(0, 0.03) : 0;
      py += Math.round(n * clamp(0, 1, p + jitter));
    }
    py = Math.min(py, seats);
    byParty[partyId] = [py, seats - py];
    yes += py;
  }
  return finishVote(s, b, chamber, { yes, byParty, roll: '' });
}

function finishVote(s: GameState, b: BillState, chamber: Chamber, t: { yes: number; byParty: Record<string, [number, number]>; roll: string }): VoteRecord {
  const { yes, byParty, roll } = t;
  const pack = getPack(s.meta.countryId);
  const filibuster = chamber.id === pack.congress.filibusterChamber && !s.flags[FILIBUSTER_OFF];
  const needed = filibuster ? pack.congress.cloture : Math.floor(chamber.seats / 2) + 1;
  // A tie in the Senate goes to the vice-president, who sides with the government.
  const tieBreak = !filibuster && chamber.id === pack.congress.filibusterChamber && yes === chamber.seats / 2 && b.sponsorParty === governingParty(s);
  const passed = yes >= needed || tieBreak;
  return { chamber: chamber.id, day: s.meta.day, yes, no: chamber.seats - yes, needed, passed, byParty, ...(roll ? { roll } : {}) };
}

function enact(s: GameState, b: BillState, def: BillDef, r: Rng): void {
  b.stage = 'law';
  b.enactedDay = s.meta.day;
  applyEffects(s, def.effects, { r, cast: {} });
  creditParty(s, b.sponsorParty, def.issues, def.blocs);
  if (b.sponsorParty === s.meta.playerPartyId) bump(s, L.laws, def.significance * (s.meta.role === 'head' ? 5 : 3));
  if (b.sponsorParty === s.meta.playerPartyId) {
    addStat(s, 'politicalCapital', 2 + def.significance);
    addStat(s, 'leadershipSecurity', def.significance);
  }
  log(s, 'congress', `The ${def.title} is signed into law.`, { tags: ['congress', 'law'], refs: [b.id] });
  if (Math.abs(def.ideology) >= 0.4) scheduleItem(s, [90, 300], { effects: [{ review: b.id }] }, {}, r);
}

function presidentDecides(s: GameState, b: BillState, def: BillDef, r: Rng): void {
  const gov = governingParty(s);
  const president = gov ? presidentId(s) : null;
  const playerIsPresident = s.meta.role === 'head';
  const opposed = gov !== null && b.sponsorParty !== gov && Math.sign(def.ideology) === (gov === twoParties(s)[0] ? -1 : 1) && Math.abs(def.ideology) > 0.25;
  if (playerIsPresident && b.sponsorParty !== s.meta.playerPartyId) {
    // The player decides through a storylet-like prompt on the Congress page; default is to sign.
    b.stage = 'president';
    log(s, 'congress', `The ${def.title} reaches your desk. Sign it or veto it.`, { tags: ['congress', 'veto'], refs: [b.id] });
    return;
  }
  if (!playerIsPresident && opposed && president) {
    b.stage = 'vetoed';
    log(s, 'congress', `The President vetoes the ${def.title}.`, { tags: ['congress', 'veto'], refs: [b.id] });
    tryOverride(s, b, def, r);
    return;
  }
  enact(s, b, def, r);
}

function tryOverride(s: GameState, b: BillState, def: BillDef, r: Rng): void {
  const chambers = s.legislature.chambers;
  const ok = chambers.every((c) => {
    const v = tally(s, b, def, c, r);
    return v.yes >= Math.ceil((c.seats * 2) / 3);
  });
  if (ok) {
    log(s, 'congress', `Congress overrides the veto. The ${def.title} becomes law anyway.`, { tags: ['congress', 'override'], refs: [b.id] });
    enact(s, b, def, r);
  }
}

export function signOrVeto(s: GameState, billStateId: string, sign: boolean, r: Rng): string | null {
  const b = s.bills[billStateId];
  const def = b ? billDef(s, b.billId) : undefined;
  if (!b || !def || b.stage !== 'president') return 'Nothing is waiting for your signature.';
  if (sign) {
    enact(s, b, def, r);
  } else {
    b.stage = 'vetoed';
    log(s, 'congress', `You veto the ${def.title}.`, { tags: ['congress', 'veto'], refs: [b.id] });
    tryOverride(s, b, def, r);
  }
  return null;
}

export function tickCongress(s: GameState, r: Rng): void {
  const pack = getPack(s.meta.countryId);
  if (s.regime.type === 'dictatorship' || s.regime.type === 'junta') return;
  for (const b of Object.values(s.bills)) {
    if ((b.stage !== 'house' && b.stage !== 'senate') || b.nextVoteDay > s.meta.day) continue;
    const def = billDef(s, b.billId);
    const chamber = s.legislature.chambers.find((c) => c.id === (b.stage === 'house' ? pack.congress.lowerChamber : pack.congress.filibusterChamber));
    if (!def || !chamber) continue;
    const v = tally(s, b, def, chamber, r);
    b.votes.push(v);
    const where = chamber.name;
    if (!v.passed) {
      b.stage = 'dead';
      log(s, 'congress', `The ${def.title} fails in the ${where}, ${v.yes} to ${v.no}${v.needed > chamber.seats / 2 + 1 ? ` (${v.needed} needed)` : ''}.`, { tags: ['congress', 'failed'], refs: [b.id] });
      if (b.sponsorParty === s.meta.playerPartyId) addStat(s, 'politicalCapital', -2);
      continue;
    }
    log(s, 'congress', `The ${def.title} passes the ${where}, ${v.yes} to ${v.no}.`, { tags: ['congress', 'passed'], refs: [b.id] });
    if (b.stage === 'house') {
      b.stage = 'senate';
      b.nextVoteDay = s.meta.day + VOTE_DELAY_DAYS;
      b.whip = Math.floor(b.whip / 2);
      b.deals = Math.floor(b.deals / 2);
    } else {
      presidentDecides(s, b, def, r);
    }
  }

  // The government brings its own agenda when the player is not running it.
  const gov = governingParty(s);
  if (gov && gov !== s.meta.playerPartyId && s.meta.day % 45 === 20) {
    const rightGov = gov === twoParties(s)[0];
    const candidates = pack.bills.filter((d) => !isLaw(s, d.id) && !activeBill(s, d.id) && (rightGov ? d.ideology > -0.15 : d.ideology < 0.15));
    if (candidates.length) introduce(s, r.pick(candidates).id, gov);
  }
}

/** How a bill would fare today, without randomness. */
export function projectBill(s: GameState, b: BillState): VoteRecord[] {
  const def = billDef(s, b.billId);
  if (!def) return [];
  return s.legislature.chambers.map((c) => tally(s, b, def, c, null));
}

export function opponentLeaderOpinion(s: GameState): number {
  const opp = otherParty(s, s.meta.playerPartyId);
  const leader = getPack(s.meta.countryId).people.find((p) => p.leaderOf === opp)?.id;
  return leader ? opinion(s, leader, s.meta.playerId) : 0;
}
