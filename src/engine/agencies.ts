/**
 * Law and administration: the agencies of state, who runs them, how
 * independent they are, and what happens when a leader tries to use them
 * as weapons. The courts, confirmations and pardons live here too.
 */
import { governingParty } from './congress';
import { addStat } from './effects';
import { addFact } from './facts';
import { log } from './log';
import { memberTally } from './members';
import { clamp, opinion, remember } from './memory';
import { getPack } from './pack';
import { scheduleItem } from './queue';
import type { Rng } from './rng';
import { breakScandal } from './scandals';
import type { BillState, Character, GameState } from './types';

export interface Agency {
  id: string;
  name: string;
  /** The post title its head holds. */
  post: string;
  headId: string | null;
  /** 0–1: how freely it refuses improper orders. */
  independence: number;
  /** 0–100 */
  morale: number;
}

export function agencyHead(s: GameState, a: Agency): Character | undefined {
  const c = a.headId ? s.characters[a.headId] : undefined;
  return c && c.status === 'active' ? c : undefined;
}

export function agencyCompetence(s: GameState, a: Agency): number {
  const h = agencyHead(s, a);
  return (h ? h.traits.competence : 0.4) * (0.6 + a.morale / 250);
}

/** Links each agency to whoever currently holds its post. */
export function linkHeads(s: GameState): void {
  for (const a of Object.values(s.agencies)) {
    const holder = Object.values(s.characters).find((c) => c.status === 'active' && (c.post === a.post || (!c.post && c.title === a.post && c.kind === 'official')));
    a.headId = holder?.id ?? null;
  }
}

/** A Senate confirmation vote on someone of a given ideology. */
export function confirmationVote(s: GameState, nominee: Character, r: Rng): { yes: number; no: number; passed: boolean } {
  const pack = getPack(s.meta.countryId);
  const senate = s.legislature.chambers.find((c) => c.id === pack.congress.filibusterChamber);
  const gov = governingParty(s) ?? s.meta.playerPartyId;
  if (!senate) return { yes: 1, no: 0, passed: true };
  const fake: BillState = { id: 'nomination', billId: 'nomination', sponsorParty: gov, stage: 'senate', introducedDay: s.meta.day, nextVoteDay: s.meta.day, whip: 0, deals: 0, memberWhip: [], memberDeals: [], votes: [], enactedDay: null };
  // Nominees are judged on ideology, with a bonus for competence and a penalty for loyalists.
  const quality = (nominee.traits.competence - 0.5) * 0.4 - (nominee.traits.loyalty - 0.5) * 0.2;
  if (s.legislature.members.some((m) => m.chamber === senate.id)) {
    const t = memberTally(s, fake, { ideology: nominee.ideology * (1 - quality) }, senate, r);
    return { yes: t.yes, no: senate.seats - t.yes, passed: t.yes > senate.seats / 2 };
  }
  const yes = senate.byParty[gov] ?? 0;
  return { yes, no: senate.seats - yes, passed: yes > senate.seats / 2 };
}

export function appoint(s: GameState, a: Agency, nominee: Character): void {
  const old = agencyHead(s, a);
  if (old && old.id !== nominee.id) {
    old.post = null;
  }
  nominee.post = a.post;
  nominee.title = a.post;
  if (nominee.kind === 'legislator' || nominee.kind === 'partyFigure') nominee.kind = nominee.partyId ? 'minister' : 'official';
  a.headId = nominee.id;
  a.morale = clamp(0, 100, a.morale + 5);
  remember(nominee, s.meta.playerId, 'promoted', s.meta.day);
}

export function fireHead(s: GameState, a: Agency, r: Rng): void {
  const h = agencyHead(s, a);
  if (!h) return;
  h.post = null;
  h.status = 'retired';
  remember(h, s.meta.playerId, 'sacked', s.meta.day);
  a.headId = null;
  a.morale = clamp(0, 100, a.morale - 20);
  if (a.independence > 0.55) {
    addStat(s, 'approval', -1.5 * a.independence);
    const f = addFact(s, {
      subjectId: s.meta.playerId,
      kind: 'firing',
      summary: `the firing of ${h.name} as ${a.post}`,
      severity: 0.35 + 0.3 * a.independence,
      evidence: 0.9,
      knownBy: [h.id],
      implicates: [s.meta.playerId],
    });
    breakScandal(s, f, r, h.id);
  } else {
    log(s, 'action', `${h.name} is out as ${a.post}.`, { tags: ['action', 'agency'], refs: [h.id] });
  }
}

/** Ordering an agency against someone. Returns whether the agency obeyed. */
export function weaponise(s: GameState, a: Agency, target: Character, kind: 'investigation' | 'audit', r: Rng): boolean {
  const h = agencyHead(s, a);
  const loyalty = h ? opinion(s, h.id, s.meta.playerId) : 0;
  const obeys = r.chance(clamp(0.05, 0.95, 1 - a.independence + loyalty * 0.4 - (h ? h.traits.integrity * 0.3 : 0)));
  const witnesses = [h?.id, Object.values(s.characters).find((c) => c.post === 'Director, Federal Bureau of Investigation' || c.title === 'Director, Federal Bureau of Investigation')?.id].filter((x): x is string => Boolean(x));
  addFact(s, {
    subjectId: s.meta.playerId,
    kind: 'weaponisedState',
    summary: kind === 'audit' ? `the order to have the IRS audit ${target.name}` : `the order to open an investigation into ${target.name}`,
    severity: obeys ? 0.75 : 0.55,
    evidence: 0.6,
    knownBy: [...new Set(witnesses)],
    implicates: h ? [s.meta.playerId, h.id] : [s.meta.playerId],
  });
  if (!obeys) {
    if (h) remember(h, s.meta.playerId, 'insulted', s.meta.day, 0.6);
    log(s, 'intel', `${h?.name ?? 'The agency'} declines to act on your request. It will not be forgotten.`, { tags: ['intel', 'refused'] });
    return false;
  }
  a.morale = clamp(0, 100, a.morale - 8);
  remember(target, s.meta.playerId, 'betrayed', s.meta.day);
  if (kind === 'investigation') {
    const f = addFact(s, { subjectId: target.id, kind: 'investigation', summary: `the federal investigation into ${target.name}`, severity: 0.5, evidence: 0.5, knownBy: [], implicates: [target.id] });
    breakScandal(s, f, r, null);
  } else {
    for (const co of Object.values(s.companies)) if (co.ownerId === target.id) co.value *= 0.95;
    log(s, 'intel', `${target.name} receives a letter from the IRS. Then another.`, { tags: ['intel', 'audit'], refs: [target.id] });
  }
  return true;
}

export function pardon(s: GameState, target: Character): void {
  const wasDetained = target.status === 'detained';
  if (wasDetained) target.status = 'active';
  for (const f of Object.values(s.facts)) if (f.subjectId === target.id) f.evidence = Math.min(f.evidence, 0.3);
  remember(target, s.meta.playerId, 'promoted', s.meta.day);
  const ally = target.partyId === s.meta.playerPartyId || opinion(s, target.id, s.meta.playerId) > 0.3;
  addStat(s, 'approval', ally ? -1.5 : 0.5);
  log(s, 'action', `You pardon ${target.name}.${ally ? ' The word "cronyism" trends within the hour.' : ''}`, { tags: ['action', 'pardon'], refs: [target.id] });
}

// ── The Court ──────────────────────────────────────────────────────

export function justices(s: GameState): Character[] {
  return Object.values(s.characters).filter((c) => c.kind === 'judge' && c.status === 'active');
}

export function courtMedian(s: GameState): number {
  const xs = justices(s)
    .map((j) => j.ideology)
    .sort((a, b) => a - b);
  if (xs.length === 0) return 0;
  return xs[Math.floor(xs.length / 2)]!;
}

/** Monthly: an aging bench sometimes opens a seat. */
export function tickCourtMonthly(s: GameState, r: Rng): void {
  const seats = getPack(s.meta.countryId).courtSeats;
  if (!seats) return;
  for (const j of justices(s)) {
    const age = j.age ?? 65;
    if (r.chance(0.0008 + Math.max(0, age - 72) * 0.0015)) {
      j.status = r.chance(0.35) ? 'dead' : 'retired';
      j.post = null;
      log(s, 'court', `${j.name} ${j.status === 'dead' ? 'has died' : 'announces retirement from the Supreme Court'}. A seat is open.`, { tags: ['court', 'vacancy'], refs: [j.id] });
    }
  }
  if (justices(s).length < seats && !s.flags['court:vacancyOpen']) {
    s.flags['court:vacancyOpen'] = true;
    scheduleItem(s, [1, 3], { storylet: s.meta.role === 'head' ? 'court-vacancy' : 'court-vacancy-opp' }, {}, r);
  }
}

/** Seats a new justice of the given leaning if the Senate confirms. */
export function nominateJustice(s: GameState, leaning: 'ideologue' | 'moderate' | 'loyalist', r: Rng): boolean {
  const pack = getPack(s.meta.countryId);
  const gov = governingParty(s) ?? s.meta.playerPartyId;
  const side = s.parties[gov]?.ideology ?? 0;
  const dir = side >= 0 ? 1 : -1;
  const ideology = leaning === 'ideologue' ? 0.8 * dir : leaning === 'moderate' ? 0.25 * dir : 0.6 * dir;
  const name = `${r.pick(pack.names.first)} ${r.pick(pack.names.last)}`;
  const id = `judge-${s.meta.day}`;
  const nominee: Character = {
    id,
    name,
    title: 'Associate Justice',
    kind: 'judge',
    partyId: null,
    factionId: null,
    outletId: null,
    traits: { ambition: 0.5, loyalty: leaning === 'loyalist' ? 0.9 : 0.5, integrity: leaning === 'loyalist' ? 0.35 : 0.8, competence: leaning === 'moderate' ? 0.85 : 0.7, temper: 0.5, vanity: 0.5, pragmatism: 0.5, hawkishness: 0.5 },
    ideology,
    status: 'active',
    post: 'Associate Justice',
    bio: `Nominated in ${s.meta.date.slice(0, 4)}.`,
    nickname: '',
    goal: { kind: 'loyal', target: null },
    memory: [],
    age: r.int(48, 60),
  };
  const v = confirmationVote(s, nominee, r);
  if (!v.passed) {
    log(s, 'court', `The Senate rejects ${name} for the Supreme Court, ${v.yes} to ${v.no}.`, { tags: ['court', 'rejected'] });
    scheduleItem(s, [20, 40], { storylet: 'court-vacancy' }, {}, r);
    return false;
  }
  s.characters[id] = nominee;
  delete s.flags['court:vacancyOpen'];
  log(s, 'court', `${name} is confirmed to the Supreme Court, ${v.yes} to ${v.no}.`, { tags: ['court', 'confirmed'], refs: [id] });
  return true;
}

/** Judicial review: a law far from the Court's median may be struck down. */
export function courtReview(s: GameState, billStateId: string): void {
  const b = s.bills[billStateId];
  const def = b ? getPack(s.meta.countryId).bills.find((x) => x.id === b.billId) : undefined;
  if (!b || !def || b.stage !== 'law') return;
  const distance = Math.abs(courtMedian(s) - def.ideology);
  if (distance < 0.8 || s.regime.judicialIndependence < 30) return;
  b.stage = 'struck';
  s.economy.pipeline = s.economy.pipeline.filter((p) => !p.label.startsWith(def.title));
  if (b.sponsorParty === s.meta.playerPartyId) {
    addStat(s, 'politicalCapital', -def.significance);
    const v = s.flags['legacy:laws'];
    s.flags['legacy:laws'] = (typeof v === 'number' ? v : 0) - def.significance * 4;
  }
  log(s, 'court', `The Supreme Court strikes down the ${def.title}, ${distance > 1.1 ? '6 to 3' : '5 to 4'}.`, { tags: ['court', 'struck'], refs: [b.id] });
}

/** A new government names its own people to every political post. */
export function reassignCabinet(s: GameState, toParty: string): void {
  // The White House staff leave with their President.
  for (const c of Object.values(s.characters)) {
    if ((c.post === 'White House Chief of Staff' || c.post === 'White House Press Secretary') && c.partyId !== toParty) {
      c.title = `Former ${c.post}`;
      c.post = null;
    }
  }
  const political = Object.values(s.agencies).filter((a) => a.independence < 0.6);
  const bench = Object.values(s.characters)
    .filter((c) => c.status === 'active' && c.partyId === toParty && (c.kind === 'minister' || c.kind === 'partyFigure') && c.title !== 'Former President' && c.id !== s.meta.playerId)
    .sort((a, b) => b.traits.competence - a.traits.competence);
  for (const a of political) {
    const old = agencyHead(s, a);
    if (old && old.partyId === toParty) continue;
    if (old) old.post = null;
    const next = bench.shift();
    if (next) {
      next.kind = 'minister';
      next.post = a.post;
      next.title = a.post;
      a.headId = next.id;
    } else {
      a.headId = null;
    }
  }
}

/** The special counsel decision. */
export function applyCounsel(s: GameState, kind: 'independent' | 'loyal' | 'fire', r: Rng): void {
  const mine = Object.values(s.scandals).filter((x) => x.subjectId === s.meta.playerId && (x.stage === 'investigation' || x.stage === 'hearings'));
  const fbi = Object.values(s.characters).find((c) => c.status === 'active' && (c.post ?? c.title) === 'Director, Federal Bureau of Investigation');
  if (kind === 'independent') {
    addStat(s, 'approval', 1);
    log(s, 'court', 'A respected former prosecutor is named special counsel, with full independence.', { tags: ['court', 'counsel'] });
    return;
  }
  for (const sc of mine) sc.evidence = clamp(0, 1, sc.evidence - (kind === 'loyal' ? 0.15 : 0.25));
  if (kind === 'fire') for (const sc of mine) sc.heat += 25;
  const f = addFact(s, {
    subjectId: s.meta.playerId,
    kind: 'obstruction',
    summary: kind === 'fire' ? 'the firing of the prosecutor investigating you' : 'the instructions given to the Attorney General about your case',
    severity: kind === 'fire' ? 0.85 : 0.6,
    evidence: kind === 'fire' ? 0.8 : 0.5,
    knownBy: fbi ? [fbi.id] : [],
    implicates: [s.meta.playerId],
  });
  if (kind === 'fire') breakScandal(s, f, r, fbi?.id ?? null);
  log(s, 'court', kind === 'fire' ? 'You fire the prosecutor. The reaction is immediate and loud.' : 'The Attorney General keeps the case in house. Quietly.', { tags: ['court', 'counsel'] });
}
