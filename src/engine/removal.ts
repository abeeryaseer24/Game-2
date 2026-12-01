/**
 * Removing a head of government. Impeachment: a House inquiry, articles, a
 * floor vote by simple majority, then a Senate trial where conviction needs
 * two-thirds. The 25th Amendment: the deputy and a majority of the cabinet
 * declare the President unable to serve; if the President contests it,
 * Congress needs two-thirds in both chambers to keep them out.
 *
 * The player may be the target (President) or the prosecutor (opposition).
 * Every member votes on the case, their party, their seat, their grudges and
 * whatever the player's whips have done to them.
 */
import { addStat } from './effects';
import { addFact } from './facts';
import { newId } from './ids';
import { log } from './log';
import { clamp, opinion, remember } from './memory';
import { getPack } from './pack';
import { scheduleItem } from './queue';
import type { Rng } from './rng';
import { deputy, presidentId, succeed } from './succession';
import { twoParties } from './elections';
import type { Interrupt } from './pipeline';
import type { Character, GameState, Member, Removal, RemovalChoice, RemovalOutcome, VoteRecord } from './types';

export const REMOVAL = {
  /** Case strength needed before a hostile House opens an inquiry, and before the President's own party will. */
  hostileThreshold: 0.4,
  friendlyThreshold: 0.8,
  inquiryDays: 40,
  committeeDays: 10,
  trialDays: [21, 32] as [number, number],
  contestDays: 21,
  cooldownDays: 180,
  stonewallBonus: 0.08,
} as const;

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
const DARK = new Set(['abuseOfOffice', 'coverup', 'selfPardon', 'weaponisedState', 'courtPurge', 'sedition', 'crackdown', 'pressIntimidation']);
const STAGE_WEIGHT = { rumour: 0.2, story: 0.45, investigation: 0.7, hearings: 0.9 } as const;

export function activeRemoval(s: GameState): Removal | undefined {
  return (s.removals ?? []).find((x) => x.outcome === null);
}

export function lastRemoval(s: GameState): Removal | undefined {
  return (s.removals ?? []).at(-1);
}

/** The sitting President's approval, whether or not the player is the President. */
export function presidentApproval(s: GameState): number {
  if (s.meta.role === 'head') return s.stats.approval;
  return clamp(15, 75, 45 - (s.stats.approval - 37) * 0.9);
}

/** How strong the case for impeachment is, 0–1, and what the articles would say. */
export function caseAgainst(s: GameState, targetId: string): { strength: number; articles: string[] } {
  let best = 0;
  const articles: string[] = [];
  for (const sc of Object.values(s.scandals)) {
    if (sc.subjectId !== targetId) continue;
    let w = 0;
    if (sc.stage === 'resolved') {
      if (sc.outcome !== 'charged' || s.meta.day - sc.stageDay > 365) continue;
      w = 1;
    } else w = STAGE_WEIGHT[sc.stage];
    const v = sc.severity * (0.4 + 0.6 * sc.evidence) * w;
    if (v > 0.12) articles.push(`Abuse of power: ${sc.title}`);
    best = Math.max(best, v);
  }
  const dark = Object.values(s.facts).filter((f) => f.public && f.implicates.includes(targetId) && DARK.has(f.kind) && s.meta.day - f.createdDay < 730);
  for (const f of dark.slice(0, 3)) if (!articles.some((a) => a.endsWith(f.summary))) articles.push(`High crimes and misdemeanors: ${f.summary}`);
  let strength = best + 0.08 * dark.length;
  if (targetId === presidentId(s) && s.regime.type !== 'democracy') strength += 0.3;
  return { strength: clamp(0, 1, strength), articles: [...new Set(articles)].slice(0, 4) };
}

/** Why the deputy and cabinet might declare the President unable to serve, 0–1. */
export function inabilityCase(s: GameState): number {
  const health = s.flags['health:incapacitated'] ? 0.45 : 0;
  return clamp(0, 1, 0.25 + (35 - s.stats.stability) / 60 + (30 - s.stats.approval) / 60 + health);
}

export function strengthOf(s: GameState, rem: Removal): number {
  if (rem.kind === 'twentyFifth') return inabilityCase(s);
  return clamp(0, 1, caseAgainst(s, rem.targetId).strength + (rem.stonewalled ? REMOVAL.stonewallBonus : 0));
}

/** Seat lean in points toward a party (positive = the seat favours that party). */
function leanToward(s: GameState, m: Member, partyId: string | null): number {
  const right = twoParties(s)[0];
  return partyId === right ? m.lean : -m.lean;
}

/** Probability that one member votes to remove (or to impeach, or to sustain an inability declaration). */
export function removalYes(s: GameState, rem: Removal, m: Member, strength = strengthOf(s, rem)): number {
  const target = s.characters[rem.targetId];
  const defendParty = target?.partyId ?? null;
  const own = m.party === defendParty;
  const approval = presidentApproval(s);
  let x: number;
  if (own) {
    x = -4.4 + 5 * strength - 1.5 * m.loyalty + 0.035 * (40 - approval) - leanToward(s, m, defendParty) / 12;
  } else {
    x = -0.9 + 4.5 * strength + 0.4 * m.loyalty - leanToward(s, m, defendParty) / 10;
  }
  if (rem.targetId === s.meta.playerId) x -= 1.5 * m.grudge;
  else if (rem.side === 'prosecute') x += 0.8 * m.grudge;
  const push = rem.side === 'defend' ? -1 : rem.side === 'prosecute' ? 1 : 0;
  const mine = m.party === s.meta.playerPartyId;
  if (mine) x += push * 0.4 * rem.whip;
  if (rem.memberWhip.includes(m.id)) x += push * 2;
  return sigmoid(x);
}

function chamberFor(s: GameState, rem: Removal): string[] {
  const pack = getPack(s.meta.countryId);
  if (rem.stage === 'trial') return [pack.congress.filibusterChamber];
  if (rem.stage === 'contest') return [pack.congress.lowerChamber, pack.congress.filibusterChamber];
  return [pack.congress.lowerChamber];
}

export function neededFor(s: GameState, rem: Removal, seats: number): number {
  return rem.stage === 'inquiry' || rem.stage === 'house' ? Math.floor(seats / 2) + 1 : Math.ceil((seats * 2) / 3);
}

/** One chamber's vote. With no dice it projects the expected count, as the whips see it. */
export function tallyRemoval(s: GameState, rem: Removal, chamberId: string, r: Rng | null): VoteRecord {
  const ch = s.legislature.chambers.find((c) => c.id === chamberId)!;
  const strength = strengthOf(s, rem);
  const needed = neededFor(s, rem, ch.seats);
  const byParty: Record<string, [number, number]> = {};
  let yes = 0;
  let expected = 0;
  let roll = '';
  const members = s.legislature.members;
  if (members.some((m) => m.chamber === chamberId)) {
    for (const m of members) {
      if (m.chamber !== chamberId) {
        roll += '-';
        continue;
      }
      const p = removalYes(s, rem, m, strength);
      expected += p;
      const v = r ? r.chance(p) : p >= 0.5;
      const pair = (byParty[m.party] ??= [0, 0]);
      if (v) {
        yes += 1;
        pair[0] += 1;
      } else pair[1] += 1;
      roll += v ? '1' : '0';
    }
    if (!r) yes = Math.round(expected);
  } else {
    // Bloc chambers: each party splits by a representative member.
    for (const [party, seats] of Object.entries(ch.byParty)) {
      const probe: Member = { id: 'probe', name: '', chamber: chamberId, state: '', seat: 0, party, faction: null, ideology: 0, loyalty: 0.6, rebel: 0.3, seniority: 5, grudge: 0, lean: 0, donors: [], characterId: null };
      const py = Math.round(seats * removalYes(s, rem, probe, strength));
      byParty[party] = [py, seats - py];
      yes += py;
    }
  }
  return { chamber: chamberId, day: s.meta.day, yes, no: ch.seats - yes, needed, passed: yes >= needed, byParty, ...(roll ? { roll } : {}) };
}

/** What the count looks like today in the chamber(s) that vote next. */
export function projectRemoval(s: GameState, rem: Removal): VoteRecord[] {
  return chamberFor(s, rem).map((c) => tallyRemoval(s, rem, c, null));
}

export function openRemoval(s: GameState, kind: Removal['kind'], targetId: string, side: Removal['side'], r: Rng): Removal {
  const pack = getPack(s.meta.countryId);
  const houseHeldByTarget = majorityOf(s, pack.congress.lowerChamber) === s.characters[targetId]?.partyId;
  const rem: Removal = {
    id: newId(s, 'removal'),
    kind,
    targetId,
    side,
    stage: kind === 'twentyFifth' ? 'contest' : houseHeldByTarget && side === 'prosecute' ? 'house' : 'inquiry',
    articles: kind === 'twentyFifth' ? ['Declaration that the President is unable to discharge the powers and duties of the office'] : caseAgainst(s, targetId).articles,
    startedDay: s.meta.day,
    nextDay: s.meta.day + (kind === 'twentyFifth' ? REMOVAL.contestDays : houseHeldByTarget && side === 'prosecute' ? 7 : REMOVAL.inquiryDays),
    whip: 0,
    memberWhip: [],
    stonewalled: false,
    votes: [],
    outcome: null,
  };
  (s.removals ??= []).push(rem);
  const name = s.characters[targetId]?.name ?? 'the President';
  if (kind === 'twentyFifth') {
    const vp = deputy(s);
    log(s, 'removal', `${vp?.name ?? 'The Vice President'} and a majority of the cabinet declare ${name} unable to discharge the duties of the office. Congress has ${REMOVAL.contestDays} days to decide.`, {
      tags: ['removal', 'twentyFifth'],
      refs: [rem.id, targetId, ...(vp ? [vp.id] : [])],
    });
  } else if (rem.stage === 'house') {
    log(s, 'removal', `With the majority refusing to hold hearings, your side forces a privileged resolution to impeach ${name}. The House votes in a week.`, { tags: ['removal', 'impeachment'], refs: [rem.id, targetId] });
  } else {
    log(s, 'removal', `The House Judiciary Committee opens an impeachment inquiry into ${name}.`, { tags: ['removal', 'impeachment', 'inquiry'], refs: [rem.id, targetId] });
  }
  void r;
  return rem;
}

function majorityOf(s: GameState, chamberId: string): string | null {
  const ch = s.legislature.chambers.find((c) => c.id === chamberId);
  if (!ch) return null;
  return Object.entries(ch.byParty).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

function close(s: GameState, rem: Removal, outcome: RemovalOutcome, text: string): void {
  rem.outcome = outcome;
  rem.stage = 'closed';
  log(s, 'removal', text, { tags: ['removal', outcome], refs: [rem.id, rem.targetId] });
}

const fmt = (v: VoteRecord) => `${v.yes} to ${v.no}`;

/** Ends the run if the player is removed. Returns the ending reason. */
function remove(s: GameState, rem: Removal, outcome: 'convicted' | 'removed'): string | null {
  const playerOut = rem.targetId === s.meta.playerId;
  succeed(s, outcome === 'convicted' ? 'removal' : 'incapacity');
  if (playerOut) return outcome === 'convicted' ? 'removedFromOffice' : 'removed25th';
  // The opposition brought down a president.
  addStat(s, 'approval', 4);
  addStat(s, 'politicalCapital', 10);
  addStat(s, 'leadershipSecurity', 10);
  return null;
}

/** Daily: opens inquiries when the case is there, and runs every stage on its day. Returns an ending reason. */
export function tickRemovals(s: GameState, r: Rng, interrupts: Interrupt[]): string | null {
  s.removals ??= [];
  if (s.regime.type === 'dictatorship' || s.regime.type === 'junta' || s.regime.type === 'revolutionary') return null;
  const rem = activeRemoval(s);
  if (!rem) {
    maybeOpen(s, r, interrupts);
    return null;
  }
  const target = s.characters[rem.targetId];
  if (!target || target.status !== 'active' || (rem.targetId !== presidentId(s))) {
    close(s, rem, 'dropped', `The proceedings against ${target?.name ?? 'the President'} lapse.`);
    return null;
  }
  if (s.meta.day < rem.nextDay) return null;
  const pack = getPack(s.meta.countryId);
  const strength = strengthOf(s, rem);

  if (rem.stage === 'inquiry') {
    if (strength < 0.2) {
      close(s, rem, 'dropped', `The impeachment inquiry into ${target.name} closes without articles.`);
      return null;
    }
    rem.articles = caseAgainst(s, rem.targetId).articles;
    if (rem.stonewalled) rem.articles.push('Obstruction of Congress');
    if (rem.articles.length === 0) rem.articles.push('Abuse of power');
    rem.stage = 'house';
    rem.nextDay = s.meta.day + REMOVAL.committeeDays;
    log(s, 'removal', `The Judiciary Committee approves ${rem.articles.length} ${rem.articles.length === 1 ? 'article' : 'articles'} of impeachment against ${target.name}. The full House votes in ${REMOVAL.committeeDays} days.`, {
      tags: ['removal', 'articles'],
      refs: [rem.id, target.id],
    });
    interrupts.push({ kind: 'impeachment', refId: rem.id, text: 'Articles of impeachment are reported.' });
    return null;
  }

  if (rem.stage === 'house') {
    const v = tallyRemoval(s, rem, pack.congress.lowerChamber, r);
    rem.votes.push(v);
    interrupts.push({ kind: 'impeachment', refId: rem.id, text: v.passed ? 'The House impeaches.' : 'The House votes down impeachment.' });
    if (!v.passed) {
      close(s, rem, 'failedInHouse', `The House rejects impeachment of ${target.name}, ${fmt(v)}.`);
      if (rem.side === 'defend') addStat(s, 'approval', 2);
      if (rem.side === 'prosecute') {
        addStat(s, 'approval', strength < 0.5 ? -2 : -0.5);
        addStat(s, 'politicalCapital', -5);
      }
      return null;
    }
    rem.stage = 'trial';
    rem.nextDay = s.meta.day + r.int(REMOVAL.trialDays[0], REMOVAL.trialDays[1]);
    rem.whip = Math.floor(rem.whip / 2);
    log(s, 'removal', `The House impeaches ${target.name}, ${fmt(v)}. The Chief Justice will preside over a trial in the Senate.`, { tags: ['removal', 'impeached'], refs: [rem.id, target.id] });
    if (rem.side === 'defend') {
      addStat(s, 'leadershipSecurity', -8);
      addStat(s, 'approval', -1);
    }
    return null;
  }

  if (rem.stage === 'trial') {
    const v = tallyRemoval(s, rem, pack.congress.filibusterChamber, r);
    rem.votes.push(v);
    interrupts.push({ kind: 'impeachment', refId: rem.id, text: v.passed ? 'The Senate convicts.' : 'The Senate acquits.' });
    if (v.passed) {
      close(s, rem, 'convicted', `The Senate convicts ${target.name}, ${fmt(v)}, and removes the President from office.`);
      return remove(s, rem, 'convicted');
    }
    close(s, rem, 'acquitted', `The Senate acquits ${target.name}, ${fmt(v)}. ${v.yes} votes to convict, ${v.needed} needed.`);
    if (rem.side === 'defend') {
      addStat(s, 'approval', 3);
      addStat(s, 'politicalCapital', 5);
    } else if (rem.side === 'prosecute') {
      addStat(s, 'politicalCapital', -4);
    }
    return null;
  }

  if (rem.stage === 'contest') {
    const votes = [pack.congress.lowerChamber, pack.congress.filibusterChamber].map((c) => tallyRemoval(s, rem, c, r));
    rem.votes.push(...votes);
    const sustained = votes.every((v) => v.passed);
    interrupts.push({ kind: 'impeachment', refId: rem.id, text: sustained ? 'Congress sustains the declaration.' : 'Congress restores the President.' });
    if (sustained) {
      close(s, rem, 'removed', `Congress sustains the declaration of inability (${votes.map(fmt).join('; ')}). ${target.name} is out.`);
      return remove(s, rem, 'removed');
    }
    close(s, rem, 'restored', `Congress fails to reach two-thirds (${votes.map(fmt).join('; ')}). ${target.name} resumes the powers of the office.`);
    const vp = deputy(s);
    if (vp && rem.targetId === s.meta.playerId) remember(vp, s.meta.playerId, 'betrayed', s.meta.day, 0.5);
    addStat(s, 'stability', -3);
    return null;
  }
  return null;
}

function cooledDown(s: GameState): boolean {
  const last = lastRemoval(s);
  return !last || s.meta.day - last.startedDay > REMOVAL.cooldownDays;
}

function maybeOpen(s: GameState, r: Rng, interrupts: Interrupt[]): void {
  if (!getPack(s.meta.countryId).succession || !cooledDown(s)) return;
  const pack = getPack(s.meta.countryId);
  // Weekly: is there a case against the sitting President?
  if (s.meta.day % 7 === 3) {
    const pres = presidentId(s);
    if (!pres) return;
    const { strength } = caseAgainst(s, pres);
    const presParty = s.characters[pres]?.partyId ?? null;
    const hostile = majorityOf(s, pack.congress.lowerChamber) !== presParty;
    if (s.meta.role === 'head') {
      if (strength >= (hostile ? REMOVAL.hostileThreshold : REMOVAL.friendlyThreshold) && r.chance(0.35)) {
        openRemoval(s, 'impeachment', pres, 'defend', r);
        scheduleItem(s, [1, 1], { storylet: 'impeachment-inquiry' }, {}, r);
        interrupts.push({ kind: 'impeachment', refId: null, text: 'The House opens an impeachment inquiry.' });
      }
    } else if (hostile && majorityOf(s, pack.congress.lowerChamber) === s.meta.playerPartyId && strength >= REMOVAL.hostileThreshold) {
      const held = s.flags['removal:heldBack'];
      if ((typeof held !== 'number' || s.meta.day - held > 90) && r.chance(0.3)) {
        s.flags['removal:heldBack'] = s.meta.day;
        scheduleItem(s, [1, 1], { storylet: 'impeachment-caucus' }, {}, r);
      }
    }
  }
  // Monthly: the deputy and the cabinet weigh the 25th Amendment against a player President.
  if (s.meta.role === 'head' && s.meta.date.endsWith('-15')) {
    const vp = deputy(s);
    if (!vp) return;
    const cabinet = Object.values(s.characters).filter((c) => c.status === 'active' && c.kind === 'minister' && c.partyId === s.meta.playerPartyId && c.post && c.id !== vp.id);
    if (cabinet.length === 0) return;
    const mood = cabinet.reduce((a, c) => a + opinion(s, c.id, s.meta.playerId), 0) / cabinet.length;
    const unwell = Boolean(s.flags['health:incapacitated']);
    const desperate = s.stats.stability < 35 || s.stats.approval < 28 || unwell;
    if (opinion(s, vp.id, s.meta.playerId) < -0.35 && mood < -0.25 && desperate && r.chance(0.25 + vp.traits.ambition * 0.2)) {
      openRemoval(s, 'twentyFifth', s.meta.playerId, 'defend', r);
      scheduleItem(s, [1, 1], { storylet: 'twenty-fifth' }, {}, r);
      interrupts.push({ kind: 'impeachment', refId: null, text: 'The 25th Amendment is invoked against you.' });
    }
  }
}

/** The player opens impeachment proceedings against the President. */
export function pushImpeachment(s: GameState, r: Rng): Removal | null {
  const pres = presidentId(s);
  if (!pres || pres === s.meta.playerId) return null;
  return openRemoval(s, 'impeachment', pres, 'prosecute', r);
}

/** The player resigns. Returns the ending reason. */
export function resignOffice(s: GameState): string {
  const rem = activeRemoval(s);
  if (rem) close(s, rem, rem.kind === 'twentyFifth' ? 'stoodAside' : 'resigned', rem.kind === 'twentyFifth' ? 'You step aside rather than fight the declaration.' : 'You resign rather than face the Senate.');
  succeed(s, 'resignation');
  return rem?.kind === 'twentyFifth' ? 'stoodAside' : 'resigned';
}

/** The choices on the impeachment and 25th Amendment decisions. */
export function applyRemovalChoice(s: GameState, choice: RemovalChoice, r: Rng): void {
  const rem = activeRemoval(s);
  if (choice === 'open') {
    if (!rem) pushImpeachment(s, r);
    return;
  }
  if (choice === 'holdBack') {
    s.flags['removal:heldBack'] = s.meta.day;
    return;
  }
  if (!rem) return;
  switch (choice) {
    case 'cooperate':
      for (const sc of Object.values(s.scandals)) if (sc.subjectId === rem.targetId && sc.stage !== 'resolved') sc.evidence = Math.min(1, sc.evidence + 0.05);
      addStat(s, 'approval', 1);
      log(s, 'removal', 'The White House turns over documents and makes witnesses available.', { tags: ['removal', 'cooperate'], refs: [rem.id] });
      return;
    case 'stonewall':
      rem.stonewalled = true;
      rem.whip += 1;
      rem.nextDay = Math.max(s.meta.day + 14, rem.nextDay - 10);
      log(s, 'removal', 'The White House claims executive privilege and tells every witness to ignore the subpoenas.', { tags: ['removal', 'stonewall'], refs: [rem.id] });
      return;
    case 'counter':
      rem.whip += 2;
      addStat(s, 'approval', -0.5);
      for (const f of Object.values(s.factions)) if (f.partyId === s.meta.playerPartyId) f.mood = clamp(-1, 1, f.mood + 0.1);
      log(s, 'removal', 'You call the inquiry a coup in a suit and send your allies on every channel. The base rallies; the middle winces.', { tags: ['removal', 'counter'], refs: [rem.id] });
      return;
    case 'resign':
    case 'stepAside': {
      const reason = resignOffice(s);
      s.meta.ended = { reason, day: s.meta.day };
      return;
    }
    case 'contest':
      rem.whip += 1;
      log(s, 'removal', 'You send Congress your written declaration that no inability exists, and start calling members.', { tags: ['removal', 'contest'], refs: [rem.id] });
      return;
    case 'purge': {
      const signers = Object.values(s.characters).filter(
        (c: Character) => c.status === 'active' && c.kind === 'minister' && c.partyId === s.meta.playerPartyId && c.post && opinion(s, c.id, s.meta.playerId) < -0.1 && c.id !== deputy(s)?.id,
      );
      for (const c of signers) {
        remember(c, s.meta.playerId, 'sacked', s.meta.day);
        log(s, 'resignation', `${c.name} is fired as ${c.post}.`, { tags: ['resignation', 'purge'], refs: [c.id] });
        c.post = null;
        c.status = 'retired';
      }
      addStat(s, 'stability', -8);
      addStat(s, 'approval', -4);
      addFact(s, { subjectId: s.meta.playerId, kind: 'abuseOfOffice', summary: 'the night you fired the cabinet that tried to remove you', severity: 0.6, evidence: 1, knownBy: [], implicates: [s.meta.playerId] }).public = true;
      close(s, rem, 'restored', `With ${signers.length} signatories gone, the declaration no longer has a cabinet majority behind it. You resume the powers of the office.`);
      return;
    }
  }
}
