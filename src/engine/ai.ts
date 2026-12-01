/**
 * AI characters. Each has a goal reviewed monthly from traits and opinion,
 * and acts on it daily: rivals plot, journalists dig.
 */
import { addStat } from './effects';
import { addFact, learn } from './facts';
import { log } from './log';
import { clamp, opinion } from './memory';
import type { Rng } from './rng';
import type { Character, GameState, Goal } from './types';

export const PLOT_THRESHOLD = 10;

function others(s: GameState): Character[] {
  return Object.values(s.characters).filter((c) => c.status === 'active' && c.id !== s.meta.playerId);
}

export function chooseGoal(s: GameState, c: Character): Goal {
  const player = s.characters[s.meta.playerId];
  const sameParty = c.partyId !== null && c.partyId === player?.partyId;
  if (c.kind === 'journalist') return { kind: 'expose', target: null };
  if (c.kind === 'donor') return { kind: 'profit', target: null };
  if (c.kind === 'tycoon') return { kind: c.traits.vanity > 0.7 || c.traits.ambition > 0.85 ? 'influence' : 'profit', target: null };
  if (sameParty && c.traits.ambition > 0.7 && opinion(s, c.id, s.meta.playerId) < 0) {
    return { kind: 'becomeLeader', target: s.meta.playerId };
  }
  if (c.kind === 'legislator') return c.traits.ambition > 0.5 ? { kind: 'getPost', target: null } : { kind: 'protectSeat', target: null };
  return { kind: 'loyal', target: null };
}

export function reviewGoals(s: GameState): void {
  for (const c of others(s)) {
    const next = chooseGoal(s, c);
    if (next.kind === 'becomeLeader' && c.goal.kind !== 'becomeLeader') {
      log(s, 'intel', `${c.name} is said to be counting supporters.`, { tags: ['intel', 'plot'], refs: [c.id] });
    }
    c.goal = next;
  }
}

export function aiDaily(s: GameState, r: Rng): void {
  for (const c of others(s)) {
    if (c.goal.kind === 'becomeLeader') plot(s, c, r);
  }
  journalistsDig(s, r);
}

function plot(s: GameState, c: Character, r: Rng): void {
  if (opinion(s, c.id, s.meta.playerId) >= -0.2) return;
  if (!r.chance(c.traits.ambition * 0.05)) return;
  const key = `plot:${c.id}`;
  const n = (typeof s.flags[key] === 'number' ? (s.flags[key] as number) : 0) + 1;
  s.flags[key] = n;
  if (n % PLOT_THRESHOLD !== 0) return;
  addStat(s, 'leadershipSecurity', -5);
  const allies = others(s).filter((x) => x.factionId !== null && x.factionId === c.factionId && x.id !== c.id).map((x) => x.id);
  addFact(s, {
    subjectId: c.id,
    kind: 'plot',
    summary: `${c.name}'s private canvass for the leadership`,
    severity: 0.4,
    evidence: 0.5,
    knownBy: [c.id, ...allies],
    implicates: [c.id],
  });
  log(s, 'intel', `Colleagues report that ${c.name} has been sounding out a challenge.`, { tags: ['intel', 'plot'], refs: [c.id] });
}

function journalistsDig(s: GameState, r: Rng): void {
  const reporters = others(s).filter((c) => c.goal.kind === 'expose');
  if (reporters.length === 0) return;
  const leads = Object.values(s.facts).filter((f) => !f.public && f.evidence >= 0.3 && s.characters[f.subjectId]?.partyId);
  for (const j of reporters) {
    for (const f of leads) {
      if (!f.knownBy.includes(j.id) && r.chance(0.01 * j.traits.competence)) learn(s, f.id, j.id);
    }
  }
}

/** Monthly: security drifts toward what approval and party mood can sustain. */
export function tickLeadershipMonthly(s: GameState): void {
  const player = s.characters[s.meta.playerId];
  const own = Object.values(s.factions).filter((f) => f.partyId === player?.partyId);
  const mood = own.length ? own.reduce((a, f) => a + f.mood, 0) / own.length : 0;
  const target = clamp(0, 100, 40 + s.stats.approval * 0.5 + mood * 20);
  addStat(s, 'leadershipSecurity', 0.2 * (target - s.stats.leadershipSecurity));
  const income = clamp(0, 8, 2 + (s.stats.approval - 50) / 10 + mood * 4);
  addStat(s, 'politicalCapital', income);
}
