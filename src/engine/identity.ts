/**
 * Reading a person at a glance: what kind of figure they are, who backs
 * them, what they want, how they feel about you and why, and what they can
 * do to you. Everything is derived from state; nothing here is stored.
 */
import { decayedWeight, opinion } from './memory';
import { getPack } from './pack';
import type { Character, GameState, MemoryKind } from './types';

const KIND_ARCHETYPE: Record<Character['kind'], string> = {
  player: 'You',
  minister: 'Senior official of the administration',
  legislator: 'Member of Congress',
  partyFigure: 'Party heavyweight',
  journalist: 'Reporter',
  official: 'Career official',
  donor: 'Political donor',
  activist: 'Organiser',
  tycoon: 'Billionaire',
  officer: 'Military officer',
  personality: 'Public figure',
  judge: 'Federal judge',
  athlete: 'Athlete',
  foreignLeader: 'Foreign head of government',
};

const GOAL_AGENDA: Record<Character['goal']['kind'], string> = {
  loyal: 'Keep their job and stay out of trouble.',
  getPost: 'A bigger job, and they are telling people so.',
  protectSeat: 'Hold on to their seat whatever it takes.',
  becomeLeader: 'Your job.',
  expose: 'The story that ends you.',
  profit: 'Money, contracts and favourable rules.',
  influence: 'A say in what you do, and credit for it.',
};

const MEMORY_REASON: Record<MemoryKind, string> = {
  complimented: 'you praised them',
  favour: 'you did them a favour',
  promoted: 'you promoted them',
  promiseKept: 'you kept a promise',
  insulted: 'you insulted them',
  threatened: 'you threatened them',
  humiliated: 'you humiliated them in public',
  promiseBroken: 'you broke a promise',
  sacked: 'you fired them',
  betrayed: 'they feel betrayed by you',
};

export type Disposition = 'devoted' | 'warm' | 'neutral' | 'cool' | 'hostile' | 'enemy';

export function disposition(o: number): Disposition {
  return o > 0.5 ? 'devoted' : o > 0.15 ? 'warm' : o > -0.15 ? 'neutral' : o > -0.4 ? 'cool' : o > -0.7 ? 'hostile' : 'enemy';
}

export interface Identity {
  archetype: string;
  backing: string;
  agenda: string;
  disposition: Disposition;
  opinion: number;
  /** Why they feel the way they do, strongest first. */
  reasons: string[];
  /** What they could do to you. */
  leverage: string[];
}

export function backingOf(s: GameState, c: Character): string {
  const parts: string[] = [];
  if (c.partyId) parts.push(s.parties[c.partyId]?.shortName ?? c.partyId);
  if (c.factionId) parts.push(s.factions[c.factionId]?.name ?? '');
  if (c.outletId) parts.push(s.outlets[c.outletId]?.name ?? '');
  const firms = Object.values(s.companies).filter((x) => x.ownerId === c.id);
  if (firms.length) parts.push(firms.map((f) => f.name).join(', '));
  const nation = Object.values(s.nations).find((n) => n.leaderId === c.id);
  if (nation) {
    const pr = getPack(s.meta.countryId).nations.find((n) => n.id === nation.id)?.profile;
    parts.push(`${nation.name}${pr ? `, ${pr.government.toLowerCase()}` : ''}`);
  }
  if (c.kind === 'judge') parts.push(`appointed for life, ${c.ideology > 0.2 ? 'conservative' : c.ideology < -0.2 ? 'liberal' : 'swing'}`);
  if (c.kind === 'official') parts.push('career service');
  if (c.kind === 'officer') parts.push('the armed forces');
  return parts.filter(Boolean).join(' · ') || 'Independent';
}

export function identityOf(s: GameState, c: Character): Identity {
  const me = s.meta.playerId;
  const o = c.id === me ? 1 : opinion(s, c.id, me);
  const reasons = c.memory
    .filter((m) => m.about === me)
    .map((m) => ({ m, w: decayedWeight(m, s.meta.day) }))
    .filter((x) => Math.abs(x.w) > 0.05)
    .sort((a, b) => Math.abs(b.w) - Math.abs(a.w))
    .slice(0, 3)
    .map((x) => MEMORY_REASON[x.m.kind]);
  const uniq = [...new Set(reasons)];
  if (!uniq.length && c.id !== me) {
    if (c.partyId && c.partyId !== s.meta.playerPartyId) uniq.push('you are on the other side');
    else if (c.partyId === s.meta.playerPartyId) uniq.push('you lead their party');
  }

  const leverage: string[] = [];
  const secrets = Object.values(s.facts).filter((f) => !f.public && f.knownBy.includes(c.id) && f.implicates.includes(me));
  if (secrets.length) leverage.push(`Knows ${secrets.length === 1 ? 'a secret' : `${secrets.length} secrets`} that could hurt you`);
  const pac = Object.values(s.campaign.groups).find((g) => g.tycoonId === c.id);
  if (pac) leverage.push(`Funds ${pac.name}, up to $${pac.capacity}M a month`);
  if (c.outletId) {
    const out = s.outlets[c.outletId];
    if (out) leverage.push(`Writes for ${out.name}, read by ${Math.round(out.reach * 100)}% of the country`);
  }
  const seat = s.legislature.members.find((m) => m.characterId === c.id);
  if (seat) leverage.push(`A vote in the ${s.legislature.chambers.find((x) => x.id === seat.chamber)?.name ?? seat.chamber}`);
  const agency = Object.values(s.agencies).find((a) => a.headId === c.id);
  if (agency) leverage.push(`Runs ${agency.name}${agency.independence >= 0.6 ? ', and does not take orders' : ''}`);
  const nation = Object.values(s.nations).find((n) => n.leaderId === c.id);
  if (nation) {
    const pr = getPack(s.meta.countryId).nations.find((n) => n.id === nation.id)?.profile;
    if (pr) leverage.push(pr.leverage);
  }
  if (c.goal.kind === 'becomeLeader') leverage.push('Could challenge you for the party');

  return {
    archetype: c.archetype ?? KIND_ARCHETYPE[c.kind],
    backing: backingOf(s, c),
    agenda: c.agenda ?? GOAL_AGENDA[c.goal.kind],
    disposition: c.id === me ? 'devoted' : disposition(o),
    opinion: o,
    reasons: uniq,
    leverage,
  };
}
