/**
 * The 535: every seat a named member from a real state, voting on their
 * own judgement, their district, their party, their donors and their
 * feelings about the player.
 */
import { clamp } from './memory';
import type { CountryPack } from './pack';
import type { Rng } from './rng';
import type { BillState, Chamber, Character, GameState, Member } from './types';

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

/** House seats per state: electoral votes minus the two senators. */
export function houseSeatsByState(pack: CountryPack): Record<string, number> {
  const out: Record<string, number> = {};
  for (const u of pack.units) {
    if (u.state === 'DC') continue;
    out[u.state] = (out[u.state] ?? 0) + u.ev;
  }
  for (const k of Object.keys(out)) out[k] = (out[k] ?? 0) - 2;
  return out;
}

function stateLean(pack: CountryPack, state: string): number {
  return pack.units.find((u) => u.id === state)?.lean ?? 0;
}

function pickFaction(s: { factions: GameState['factions'] }, party: string, ideology: number, r: Rng): string | null {
  const fs = Object.values(s.factions).filter((f) => f.partyId === party);
  if (fs.length === 0) return null;
  return r.weighted(fs, (f) => f.strength / (0.15 + Math.abs(f.ideology - ideology)))?.id ?? fs[0]!.id;
}

/**
 * Seats every member. Party control matches the chamber counts already in
 * state; districts are filled most-right-leaning first for the right party.
 */
export function generateMembers(s: GameState, pack: CountryPack, r: Rng, name: () => string, rightParty: string, leftParty: string): Member[] {
  const members: Member[] = [];
  const party = (id: string) => s.parties[id]!;
  const house = s.legislature.chambers.find((c) => c.id === pack.congress.lowerChamber);
  const senate = s.legislature.chambers.find((c) => c.id === pack.congress.filibusterChamber);

  const make = (chamber: string, state: string, seat: number, lean: number, p: string): Member => {
    const ideology = clamp(-1, 1, party(p).ideology + lean * 0.012 + r.normal(0, 0.12));
    return {
      id: `m-${chamber}-${state}-${seat}`,
      name: name(),
      chamber,
      state,
      seat,
      party: p,
      faction: pickFaction(s, p, ideology, r),
      ideology: Math.round(ideology * 100) / 100 + 0,
      loyalty: Math.round(r.range(0.3, 0.95) * 100) / 100,
      rebel: Math.round(r.range(0, 0.6) * 100) / 100,
      seniority: r.int(1, 30),
      grudge: 0,
      lean: Math.round(lean) + 0,
      donors: [],
      characterId: null,
    };
  };

  if (house) {
    const seats: { state: string; seat: number; lean: number }[] = [];
    for (const [state, n] of Object.entries(houseSeatsByState(pack))) {
      const base = stateLean(pack, state);
      for (let i = 1; i <= n; i++) seats.push({ state, seat: i, lean: base + r.normal(0, 11) });
    }
    seats.sort((a, b) => b.lean - a.lean);
    const rightSeats = house.byParty[rightParty] ?? Math.round(seats.length / 2);
    seats.forEach((x, i) => members.push(make(house.id, x.state, x.seat, x.lean, i < rightSeats ? rightParty : leftParty)));
  }
  if (senate) {
    const seats: { state: string; cls: number; lean: number }[] = [];
    for (const u of pack.units) {
      if (u.id !== u.state || u.senateClasses.length === 0) continue;
      for (const cls of u.senateClasses) seats.push({ state: u.state, cls, lean: u.lean + r.normal(0, 4) });
    }
    seats.sort((a, b) => b.lean - a.lean);
    const rightSeats = senate.byParty[rightParty] ?? Math.round(seats.length / 2);
    seats.forEach((x, i) => members.push(make(senate.id, x.state, x.cls, x.lean, i < rightSeats ? rightParty : leftParty)));
  }
  return members;
}

/** Gives notable legislators among the characters a real seat, so they vote under their own name. */
export function seatNotables(s: GameState, notables: Character[]): void {
  for (const c of notables) {
    const senatorish = /Senat/i.test(c.title) || /Senat/i.test(c.post ?? '');
    const pool = s.legislature.members.filter((m) => m.party === c.partyId && m.characterId === null && (senatorish ? m.chamber === 'senate' : m.chamber === 'house'));
    const m = pool[0];
    if (!m) continue;
    m.name = c.name;
    m.characterId = c.id;
    m.ideology = c.ideology;
    m.faction = c.factionId ?? m.faction;
  }
}

export function syncChambers(s: GameState): void {
  if (s.legislature.members.length === 0) return;
  for (const ch of s.legislature.chambers) {
    const byParty: Record<string, number> = {};
    for (const m of s.legislature.members) if (m.chamber === ch.id) byParty[m.party] = (byParty[m.party] ?? 0) + 1;
    ch.byParty = byParty;
  }
}

export interface BillLike {
  ideology: number;
  /** Company or group ids that want this bill (+) or oppose it (−). */
  lobby?: Record<string, number>;
}

/** Probability that one member votes yes. */
export function memberYes(s: GameState, m: Member, b: BillState, def: BillLike): number {
  const alignment = 1 - Math.abs(def.ideology - m.ideology) / 2;
  const own = m.party === b.sponsorParty;
  let x = 7 * (alignment - 0.62) + (own ? 1.2 + m.loyalty : -(1 + m.loyalty));
  if (m.party === s.meta.playerPartyId) {
    const mood = m.faction ? (s.factions[m.faction]?.mood ?? 0) : 0;
    x += 0.35 * b.whip + 1.2 * mood;
  } else {
    x += 0.45 * b.deals;
  }
  if (b.memberWhip.includes(m.id)) x += 1.5;
  if (b.memberDeals.includes(m.id)) x += 2.2;
  // Players who are popular with a member can lean on them; grudges cut the other way.
  if (b.sponsorParty === s.meta.playerPartyId) x += 1.0 * m.grudge;
  // Constituency: a right-leaning seat rewards right-leaning bills.
  x += (m.lean / 20) * def.ideology * 1.2;
  if (def.lobby) for (const d of m.donors) x += (def.lobby[d] ?? 0) * 0.8;
  return sigmoid(x);
}

export function memberTally(
  s: GameState,
  b: BillState,
  def: BillLike,
  chamber: Chamber,
  r: Rng | null,
): { yes: number; byParty: Record<string, [number, number]>; roll: string } {
  let yes = 0;
  let expected = 0;
  const byParty: Record<string, [number, number]> = {};
  let roll = '';
  for (const m of s.legislature.members) {
    if (m.chamber !== chamber.id) {
      roll += '-';
      continue;
    }
    const p = memberYes(s, m, b, def);
    expected += p;
    const v = r ? r.chance(clamp(0, 1, p + (r.float() - 0.5) * m.rebel * 0.3)) : p >= 0.5;
    const pair = (byParty[m.party] ??= [0, 0]);
    if (v) {
      yes += 1;
      pair[0] += 1;
    } else pair[1] += 1;
    roll += v ? '1' : '0';
  }
  // A projection (no dice) reports the expected count, which is what the whips actually see.
  return { yes: r ? yes : Math.round(expected), byParty, roll };
}

/** A member who loses or retires is replaced by a newcomer. */
export function replaceMember(m: Member, party: string, partyIdeology: number, name: string, r: Rng): void {
  m.name = name;
  m.party = party;
  m.ideology = Math.round(clamp(-1, 1, partyIdeology + m.lean * 0.012 + r.normal(0, 0.12)) * 100) / 100 + 0;
  m.loyalty = Math.round(r.range(0.3, 0.95) * 100) / 100;
  m.rebel = Math.round(r.range(0, 0.6) * 100) / 100;
  m.seniority = 0;
  m.grudge = 0;
  m.donors = [];
  m.characterId = null;
}

/** Each member takes money from one to three funders close to their politics, preferring home-state companies. */
export function assignDonors(s: GameState, r: Rng): void {
  const funders: { id: string; lean: number; state: string | null }[] = [
    ...Object.values(s.companies).map((c) => ({ id: c.id, lean: c.lean, state: c.hqState ?? null })),
    ...Object.values(s.campaign.groups)
      .filter((g) => g.kind === 'interest' || g.kind === 'superPac')
      .map((g) => ({ id: g.id, lean: g.lean, state: null })),
  ];
  if (funders.length === 0) return;
  for (const m of s.legislature.members) {
    const n = r.int(1, 3);
    const picked = new Set<string>();
    for (let i = 0; i < n; i++) {
      const f = r.weighted(funders, (x) => (picked.has(x.id) ? 0 : (x.state === m.state ? 3 : 1) / (0.15 + Math.abs(x.lean - m.ideology))));
      if (f) picked.add(f.id);
    }
    m.donors = [...picked];
  }
}
