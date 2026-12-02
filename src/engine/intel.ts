/**
 * The quiet side of foreign policy: covert operations, arms sales and the
 * alliances that get tested. Covert operations work more often with a good
 * spymaster against a weak target, and when they fail they can come out.
 * Treaty allies get probed by adversaries; a President who reaffirmed the
 * commitment deters the probe, one who did not loses the ally's trust.
 */
import { addStat } from './effects';
import { addFact } from './facts';
import { log } from './log';
import { clamp, remember } from './memory';
import { getPack } from './pack';
import type { Rng } from './rng';
import type { GameState, Nation } from './types';
import { profile, warWith } from './war';

export type CovertOp = 'cyber' | 'sabotage' | 'armRebels' | 'regimeChange';

export const COVERT: Record<CovertOp, { label: string; odds: number; text: string }> = {
  cyber: { label: 'Cyber operation', odds: 0.15, text: 'Take down their networks for a week.' },
  sabotage: { label: 'Sabotage', odds: 0, text: 'Hit a weapons plant or a pipeline.' },
  armRebels: { label: 'Arm the opposition', odds: -0.05, text: 'Guns and money for their enemies inside.' },
  regimeChange: { label: 'Topple the government', odds: -0.25, text: 'The oldest and riskiest play there is.' },
};

function spymaster(s: GameState) {
  return Object.values(s.characters).find((c) => c.status === 'active' && (c.post === 'Director of the CIA' || c.title === 'Director of the CIA'));
}

export function covertOdds(s: GameState, n: Nation, op: CovertOp): number {
  const chief = spymaster(s);
  return clamp(0.05, 0.9, 0.4 + (chief ? (chief.traits.competence - 0.5) * 0.6 : 0) - profile(s, n.id).power / 250 + COVERT[op].odds);
}

/** Runs one covert operation. Returns true on success. */
export function runCovert(s: GameState, n: Nation, op: CovertOp, r: Rng, replaceLeader: (s: GameState, n: Nation, r: Rng) => void): boolean {
  const w = warWith(s, n.id);
  const leader = s.characters[n.leaderId];
  if (r.chance(covertOdds(s, n, op))) {
    if (op === 'cyber') {
      n.tension = clamp(0, 100, n.tension + 3);
      if (w) w.momentum = clamp(-100, 100, w.momentum + 8);
    } else if (op === 'sabotage') {
      n.tension = clamp(0, 100, n.tension + 6);
      if (w) w.momentum = clamp(-100, 100, w.momentum + 15);
    } else if (op === 'armRebels') {
      n.tension = clamp(0, 100, n.tension + 8);
      if (w) w.momentum = clamp(-100, 100, w.momentum + 10);
      s.flags[`rebels:${n.id}`] = ((s.flags[`rebels:${n.id}`] as number) ?? 0) + 1;
    } else {
      replaceLeader(s, n, r);
      n.tension = clamp(0, 100, n.tension - 15);
    }
    log(s, 'intel', `The ${COVERT[op].label.toLowerCase()} against ${n.name} works. Nobody in ${n.name} can prove who did it.`, { tags: ['intel', 'covert', 'success'], refs: [n.id] });
    return true;
  }
  const exposed = r.chance(op === 'regimeChange' ? 0.7 : 0.45);
  n.tension = clamp(0, 100, n.tension + (exposed ? 15 : 5));
  if (leader) remember(leader, s.meta.playerId, exposed ? 'betrayed' : 'threatened', s.meta.day, 0.6);
  if (exposed) {
    addFact(s, { subjectId: s.meta.playerId, kind: 'abuseOfOffice', summary: `the failed covert operation in ${n.name}`, severity: 0.5, evidence: 0.8, knownBy: [], implicates: [s.meta.playerId] }).public = true;
    s.powerBases.foreign = clamp(0, 100, s.powerBases.foreign - 8);
    addStat(s, 'approval', -1.5);
    log(s, 'intel', `The ${COVERT[op].label.toLowerCase()} in ${n.name} fails, and ${n.name} parades the evidence on television.`, { tags: ['intel', 'covert', 'exposed'], refs: [n.id] });
  } else {
    log(s, 'intel', `The ${COVERT[op].label.toLowerCase()} in ${n.name} goes nowhere. At least nobody knows.`, { tags: ['intel', 'covert', 'failed'], refs: [n.id] });
  }
  return false;
}

/** An arms sale: money and a friend, at the price of the buyer's rivals and, for autocracies, your conscience. */
export function sellArms(s: GameState, n: Nation): void {
  const p = profile(s, n.id);
  const revenue = Math.round(5 + p.trade / 60);
  s.stats.treasury += revenue;
  const leader = s.characters[n.leaderId];
  if (leader) remember(leader, s.meta.playerId, 'favour', s.meta.day, 0.5);
  s.defense.munitions = clamp(0, 100, s.defense.munitions - 4);
  for (const o of Object.values(s.nations)) if (o.id !== n.id && (o.stance === 'rival' || o.stance === 'adversary')) o.tension = clamp(0, 100, o.tension + 2);
  const autocracy = /monarch|authoritarian|dictator|theocr|one-party/i.test(p.government);
  if (autocracy) {
    addStat(s, 'approval', -0.5);
    log(s, 'world', `You approve a $${revenue}bn arms sale to ${n.name}. Human-rights groups and half your own party object.`, { tags: ['world', 'arms'], refs: [n.id] });
  } else log(s, 'world', `You approve a $${revenue}bn arms sale to ${n.name}.`, { tags: ['world', 'arms'], refs: [n.id] });
}

export function reaffirm(s: GameState, n: Nation): void {
  s.flags[`treaty:affirmed:${n.id}`] = s.meta.day;
  const leader = s.characters[n.leaderId];
  if (leader) remember(leader, s.meta.playerId, 'promiseKept', s.meta.day, 0.4);
  log(s, 'world', `You stand beside ${leader?.name ?? 'their leader'} and say the commitment to ${n.name} is ironclad.`, { tags: ['world', 'treaty'], refs: [n.id] });
}

/** Monthly: adversaries probe treaty allies. */
export function tickAlliancesMonthly(s: GameState, r: Rng): void {
  if (s.meta.role !== 'head') return;
  const allies = Object.values(s.nations).filter((n) => n.treaty && !n.atWar);
  for (const foe of Object.values(s.nations)) {
    if ((foe.stance !== 'adversary' && foe.stance !== 'rival') || foe.tension < 70 || !allies.length || !r.chance(0.04)) continue;
    const ally = r.pick(allies);
    const affirmed = s.flags[`treaty:affirmed:${ally.id}`];
    const leader = s.characters[ally.leaderId];
    if (typeof affirmed === 'number' && s.meta.day - affirmed < 180) {
      foe.tension = clamp(0, 100, foe.tension - 8);
      log(s, 'world', `${foe.name} probes ${ally.name}'s defences, finds American ships already there, and pulls back.`, { tags: ['world', 'treaty', 'deterred'], refs: [foe.id, ally.id] });
    } else {
      if (leader) remember(leader, s.meta.playerId, 'insulted', s.meta.day, 0.4);
      s.powerBases.foreign = clamp(0, 100, s.powerBases.foreign - 3);
      log(s, 'world', `${foe.name} probes ${ally.name}'s defences. ${ally.name} asks, in public, whether the American guarantee still means anything.`, { tags: ['world', 'treaty', 'probe'], refs: [foe.id, ally.id] });
    }
  }
}

export function treatyAllies(s: GameState): Nation[] {
  void getPack;
  return Object.values(s.nations).filter((n) => n.treaty);
}
