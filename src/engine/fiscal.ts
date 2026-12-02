/**
 * Government funding deadlines and shutdowns. Funding lapses on a date; an
 * opposition with enough votes to block (a filibuster in the Senate or a
 * House majority) can force a shutdown, and every week someone has to blink.
 */
import { closeCrisis, openCrisis } from './crises';
import { addStat } from './effects';
import { otherParty } from './elections';
import { log } from './log';
import { clamp, opinion } from './memory';
import { getPack } from './pack';
import type { Rng } from './rng';
import { castRoles, findStorylet, fireStorylet } from './storylets';
import { dayToIso, daysBetween } from './time';
import type { GameState } from './types';

export const FUNDED_UNTIL = 'fiscal:fundedUntil';
export const STANCE = 'fiscal:stance';
export const SHUTDOWN = 'fiscal:shutdown';

export function fundedUntil(s: GameState): string | null {
  const v = s.flags[FUNDED_UNTIL];
  return typeof v === 'string' ? v : null;
}

/** The next start of a fiscal year strictly after today. */
export function nextFiscalYear(s: GameState): string {
  const pack = getPack(s.meta.countryId);
  const md = pack.fiscal?.yearStart ?? '10-01';
  const y = Number(s.meta.date.slice(0, 4));
  const thisYear = `${y}-${md}`;
  return s.meta.date < thisYear ? thisYear : `${y + 1}-${md}`;
}

export function canBlock(s: GameState, partyId: string): boolean {
  const pack = getPack(s.meta.countryId);
  const f = pack.fiscal;
  if (!f) return false;
  const senate = s.legislature.chambers.find((c) => c.id === f.blockingChamber);
  const house = s.legislature.chambers.find((c) => c.id === f.majorityChamber);
  const filibuster = (senate?.byParty[partyId] ?? 0) >= f.blockingSeats;
  const houseMajority = house ? (house.byParty[partyId] ?? 0) > house.seats / 2 : false;
  return filibuster || houseMajority;
}

function opponentLeader(s: GameState): string | null {
  const pack = getPack(s.meta.countryId);
  return pack.people.find((p) => p.leaderOf === otherParty(s, s.meta.playerPartyId))?.id ?? null;
}

function fireByRole(s: GameState, r: Rng, govId: string, oppId: string): void {
  const library = getPack(s.meta.countryId).storylets;
  const st = findStorylet(library, s.meta.role === 'head' ? govId : oppId);
  if (!st) return;
  const cast = castRoles(s, st, r);
  if (cast) fireStorylet(s, st, cast, r);
}

export function tickFiscal(s: GameState, r: Rng): void {
  const pack = getPack(s.meta.countryId);
  if (!pack.fiscal || s.regime.type === 'dictatorship' || s.regime.type === 'junta') return;
  const deadline = fundedUntil(s);
  if (!deadline || typeof s.flags[SHUTDOWN] === 'string') return;
  const days = daysBetween(s.meta.date, deadline);
  if (days === 21) {
    fireByRole(s, r, 'funding-showdown', 'funding-leverage');
    return;
  }
  if (days > 0) return;

  const stance = s.flags[STANCE];
  delete s.flags[STANCE];
  const me = s.meta.playerPartyId;
  const governing = s.meta.role === 'head';
  let shutdown = false;
  if (governing) {
    const opp = otherParty(s, me);
    const leader = opponentLeader(s);
    const hostile = leader ? opinion(s, leader, s.meta.playerId) < 0.2 : true;
    shutdown = stance !== 'deal' && stance !== 'short' && canBlock(s, opp) && hostile;
  } else {
    shutdown = stance === 'block' && canBlock(s, me);
  }
  if (!shutdown) {
    s.flags[FUNDED_UNTIL] = stance === 'short' ? dayToIso(s.meta.date, 75) : nextFiscalYear(s);
    log(s, 'congress', 'Congress passes the funding bill with hours to spare. The government stays open.', { tags: ['congress', 'funding'] });
    return;
  }
  const c = openCrisis(
    s,
    {
      kind: 'shutdown',
      title: 'The federal government shuts down',
      severity: 1,
      days: null,
      // Shutdown blame is shared: the President takes more of it, but not all.
      daily: governing ? { approval: -0.08, stability: -0.05 } : { approval: -0.06 },
      checkInEvery: 7,
      checkInStorylet: governing ? 'shutdown-week-gov' : 'shutdown-week-opp',
      growthHit: 0.4,
      response: 0.5,
    },
    null,
    r,
  );
  s.flags[SHUTDOWN] = c.id;
}

function endShutdown(s: GameState, playerWon: boolean): void {
  const id = s.flags[SHUTDOWN];
  if (typeof id !== 'string') return;
  closeCrisis(s, id, 'ended');
  delete s.flags[SHUTDOWN];
  s.flags[FUNDED_UNTIL] = nextFiscalYear(s);
  if (playerWon) {
    addStat(s, 'politicalCapital', 10);
    addStat(s, 'leadershipSecurity', 4);
    log(s, 'congress', 'The other side blinks. The government reopens on your terms.', { tags: ['congress', 'shutdown', 'won'] });
  } else {
    addStat(s, 'politicalCapital', -10);
    for (const f of Object.values(s.factions)) if (f.partyId === s.meta.playerPartyId) f.mood = clamp(-1, 1, f.mood - 0.1);
    log(s, 'congress', 'You give way. The government reopens, and your own side is furious.', { tags: ['congress', 'shutdown', 'lost'] });
  }
}

export function applyFiscal(s: GameState, kind: 'fundYear' | 'fundShort' | 'deal' | 'refuse' | 'block' | 'holdFirm' | 'giveIn', r: Rng): void {
  switch (kind) {
    case 'fundYear':
      s.flags[STANCE] = 'deal';
      return;
    case 'fundShort':
      s.flags[STANCE] = 'short';
      return;
    case 'deal':
      s.flags[STANCE] = 'deal';
      for (const f of Object.values(s.factions)) if (f.partyId === s.meta.playerPartyId) f.mood = clamp(-1, 1, f.mood - 0.08);
      return;
    case 'refuse':
      s.flags[STANCE] = 'refuse';
      return;
    case 'block':
      s.flags[STANCE] = 'block';
      return;
    case 'giveIn':
      endShutdown(s, false);
      return;
    case 'holdFirm': {
      const id = s.flags[SHUTDOWN];
      const c = typeof id === 'string' ? s.crises[id] : undefined;
      if (!c) return;
      const weeks = Math.max(1, (s.meta.day - c.startedDay) / 7);
      addStat(s, 'approval', -0.5);
      if (r.chance(Math.min(0.6, 0.12 * weeks))) endShutdown(s, true);
      return;
    }
  }
}
