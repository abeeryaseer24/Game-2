/**
 * The world: nations with fictional leaders who remember how they were
 * treated. Calls, trade, sanctions and strikes; tension that drifts, and
 * standoffs that become crises.
 */
import { closeCrisis, openCrisis } from './crises';
import { addPolicy } from './economy';
import { beginWar, warWith } from './war';
import { addStat } from './effects';
import { bump, L } from './legacy';
import { log } from './log';
import { clamp, inheritLedger, opinion, remember } from './memory';
import { getPack } from './pack';
import type { Rng } from './rng';
import type { Character, GameState, Nation, Stance } from './types';

export type Approach = 'compliment' | 'ask' | 'threaten' | 'promise' | 'insult';

const BASELINE: Record<Stance, number> = { ally: 10, partner: 20, neutral: 30, rival: 50, adversary: 65 };

export function leader(s: GameState, n: Nation): Character | undefined {
  return s.characters[n.leaderId];
}

/** Resolves one phone call. Returns a line for the log. */
export function call(s: GameState, n: Nation, approach: Approach, r: Rng): string {
  const l = leader(s, n);
  if (!l) return 'Nobody answers.';
  const me = s.meta.playerId;
  const o = opinion(s, l.id, me);
  const t = l.traits;
  switch (approach) {
    case 'compliment':
      remember(l, me, 'complimented', s.meta.day, 0.5 + t.vanity);
      n.tension = clamp(0, 100, n.tension - 2);
      return t.vanity > 0.7 ? `${l.name} purrs. You may have made a friend.` : `${l.name} accepts the compliment politely and moves on.`;
    case 'insult':
      remember(l, me, 'humiliated', s.meta.day, 0.5 + t.vanity / 2);
      n.tension = clamp(0, 100, n.tension + 10);
      if (n.stance === 'rival' || n.stance === 'adversary') addStat(s, 'approval', 0.5);
      return `${l.name} hangs up. Within the hour their foreign ministry has summoned your ambassador.`;
    case 'promise':
      remember(l, me, 'favour', s.meta.day, 0.6);
      s.promises.push({ id: `promise-${n.id}-${s.meta.day}`, to: l.id, key: `support for ${n.name}`, dueDay: s.meta.day + 180, fulfilled: false });
      return `You promise ${l.name} your support. They will remember whether you meant it.`;
    case 'ask': {
      const p = clamp(0.05, 0.9, 0.3 + o * 0.5 + t.pragmatism * 0.2);
      if (r.chance(p)) {
        remember(l, me, 'favour', s.meta.day, 0.2);
        addStat(s, 'approval', 0.5);
        addPolicy(s, { label: `Concession from ${n.name}`, growth: 0.05, inflation: -0.02, deficit: 0, lagDays: 60, durationDays: 365 });
        return `${l.name} agrees. It will be announced as their idea.`;
      }
      remember(l, me, 'insulted', s.meta.day, 0.3);
      return `${l.name} says no, and takes a little offence that you asked.`;
    }
    case 'threaten': {
      const p = clamp(0.05, 0.85, 0.25 + (1 - t.hawkishness) * 0.4 - t.vanity * 0.15 - o * 0.1);
      remember(l, me, 'threatened', s.meta.day);
      if (r.chance(p)) {
        addStat(s, 'approval', 1);
        addStat(s, 'leadershipSecurity', 1);
        return `${l.name} backs down. Nobody will say so in public.`;
      }
      n.tension = clamp(0, 100, n.tension + 15);
      return `${l.name} does not back down. The markets notice before the newspapers do.`;
    }
  }
}

export function setTrade(s: GameState, n: Nation, on: boolean): void {
  n.trade = on;
  if (on) addPolicy(s, { label: `Trade deal with ${n.name}`, growth: 0.1, inflation: -0.03, deficit: 0, lagDays: 180, durationDays: 2920 });
  log(s, 'world', on ? `A trade agreement with ${n.name} is signed.` : `The trade agreement with ${n.name} lapses.`, { tags: ['world', 'trade'], refs: [n.id] });
}

export function setSanctions(s: GameState, n: Nation, on: boolean): void {
  n.sanctioned = on;
  const l = leader(s, n);
  if (on) {
    n.tension = clamp(0, 100, n.tension + 20);
    if (l) remember(l, s.meta.playerId, 'betrayed', s.meta.day, 0.6);
    addPolicy(s, { label: `Sanctions on ${n.name}`, growth: -0.05, inflation: 0.05, deficit: 0, lagDays: 30, durationDays: 730 });
    if (n.trade) setTrade(s, n, false);
  } else {
    n.tension = clamp(0, 100, n.tension - 10);
  }
  log(s, 'world', on ? `Sanctions are imposed on ${n.name}.` : `Sanctions on ${n.name} are lifted.`, { tags: ['world', 'sanctions'], refs: [n.id] });
}

export function strike(s: GameState, n: Nation, r: Rng): void {
  const l = leader(s, n);
  n.tension = 100;
  n.atWar = true;
  bump(s, L.wars, 1);
  if (l) remember(l, s.meta.playerId, 'betrayed', s.meta.day);
  addStat(s, 'approval', 4);
  const c = openCrisis(
    s,
    {
      kind: 'war',
      title: `American forces strike ${n.name}`,
      severity: 0.8,
      days: null,
      daily: { stability: -0.03 },
      checkInEvery: 14,
      checkInStorylet: 'war-checkin',
      growthHit: 0.3,
      response: 0.5,
    },
    null,
    r,
  );
  n.crisisId = c.id;
  beginWar(s, n);
  for (const other of Object.values(s.nations)) {
    const ol = leader(s, other);
    if (!ol || other.id === n.id) continue;
    if (other.stance === 'ally') remember(ol, s.meta.playerId, 'insulted', s.meta.day, 0.3);
  }
  s.powerBases.foreign = clamp(0, 100, s.powerBases.foreign - 10);
}

export function ceasefire(s: GameState, n: Nation): void {
  const w = warWith(s, n.id);
  if (w) {
    w.outcome = 'ceasefire';
    w.endedDay = s.meta.day;
  }
  n.atWar = false;
  n.tension = 70;
  if (n.crisisId) closeCrisis(s, n.crisisId, 'ended');
  n.crisisId = null;
  log(s, 'world', `A ceasefire with ${n.name} takes hold.`, { tags: ['world', 'war'], refs: [n.id] });
}

export function replaceLeader(s: GameState, n: Nation, r: Rng): void {
  const pack = getPack(s.meta.countryId);
  const seed = pack.nations.find((x) => x.id === n.id);
  const old = leader(s, n);
  if (!seed || !old) return;
  const name = seed.successors.find((x) => !Object.values(s.characters).some((c) => c.name === x));
  if (!name) return;
  const id = `${n.id}-leader-${s.meta.day}`;
  const fresh: Character = {
    ...old,
    id,
    name,
    memory: [],
    traits: {
      ambition: r.range(0.3, 0.9),
      loyalty: r.range(0.2, 0.8),
      integrity: r.range(0.2, 0.8),
      competence: r.range(0.3, 0.9),
      temper: r.range(0.2, 0.8),
      vanity: r.range(0.2, 0.9),
      pragmatism: r.range(0.2, 0.9),
      hawkishness: r.range(0.2, 0.9),
    },
    nickname: '',
    bio: `Took office in ${s.meta.date.slice(0, 4)} after ${old.name}.`,
  };
  inheritLedger(old, fresh, 0.4);
  old.status = 'retired';
  old.post = null;
  s.characters[id] = fresh;
  n.leaderId = id;
  log(s, 'world', `${old.name} is out in ${n.name}. ${name} takes over, and inherits some old grudges.`, { tags: ['world', 'leader'], refs: [n.id, id] });
}

export function tickWorldMonthly(s: GameState, r: Rng): void {
  const me = s.meta.playerId;
  for (const n of Object.values(s.nations)) {
    const l = leader(s, n);
    const o = l ? opinion(s, l.id, me) : 0;
    if (!n.atWar) {
      const target = clamp(0, 100, BASELINE[n.stance] - o * 20 + (n.sanctioned ? 15 : 0));
      n.tension = clamp(0, 100, n.tension + 0.25 * (target - n.tension) + r.normal(0, 2));
    }
    if (n.stance === 'adversary' && r.chance(0.12)) {
      n.tension = clamp(0, 100, n.tension + 12);
      log(s, 'world', `${n.name} stages military exercises close to an American ally. The Pentagon calls it a provocation.`, { tags: ['world', 'provocation'], refs: [n.id] });
    }
    if (!n.atWar && !n.crisisId && n.tension >= 85 && s.meta.role === 'head') {
      const c = openCrisis(
        s,
        { kind: 'standoff', title: `A military standoff with ${n.name}`, severity: 0.6, days: [30, 75], daily: { stability: -0.05, approval: -0.02 }, checkInEvery: 10, checkInStorylet: 'standoff-checkin', response: 0.45 },
        null,
        r,
      );
      n.crisisId = c.id;
    }
    if (n.crisisId && s.crises[n.crisisId]?.outcome) {
      n.crisisId = null;
      if (!n.atWar) n.tension = Math.min(n.tension, 70);
    }
    if (r.chance(0.012)) replaceLeader(s, n, r);
  }
}

export function nationForCrisis(s: GameState, crisisId: string): Nation | undefined {
  return Object.values(s.nations).find((n) => n.crisisId === crisisId);
}
