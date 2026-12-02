/**
 * War as a campaign, not a switch. Once shooting starts the President still
 * has every lever: escalate or pull back, ask Congress to authorise it or
 * pay for it, blockade, build a coalition, open a back channel, sue for a
 * ceasefire, or withdraw. The war runs week by week on readiness, munitions,
 * allies and the enemy's strength; it costs money, lives and patience; and
 * after sixty days without authorisation Congress votes on pulling out.
 */
import { closeCrisis } from './crises';
import { addPolicy } from './economy';
import { addStat } from './effects';
import { governingParty } from './congress';
import { otherParty } from './elections';
import { addFact } from './facts';
import { newId } from './ids';
import { bump, L } from './legacy';
import { log } from './log';
import { memberTally } from './members';
import { clamp, opinion, remember } from './memory';
import { getPack, type NationProfile } from './pack';
import type { Rng } from './rng';
import type { BillState, GameState, Nation, War, WarLevel } from './types';
import { FILIBUSTER_OFF } from './congress';

export const WAR = {
  powersDays: 60,
  withdrawDays: 30,
  /** $bn a month at each level. */
  monthlyCost: [0, 6, 18, 40, 85] as const,
  levelName: ['', 'Strikes', 'Air and sea campaign', 'Ground war', 'Full mobilisation'] as const,
} as const;

const DEFAULT_PROFILE: NationProfile = { power: 40, nuclear: false, trade: 20, government: 'Government', interests: '', leverage: '' };

export function profile(s: GameState, nationId: string): NationProfile {
  return getPack(s.meta.countryId).nations.find((n) => n.id === nationId)?.profile ?? DEFAULT_PROFILE;
}

export function warWith(s: GameState, nationId: string): War | undefined {
  return Object.values(s.wars ?? {}).find((w) => w.nationId === nationId && w.outcome === null);
}

export function openWars(s: GameState): War[] {
  return Object.values(s.wars ?? {}).filter((w) => w.outcome === null);
}

/** Starts a war record when the shooting starts. */
export function beginWar(s: GameState, n: Nation): War {
  const existing = warWith(s, n.id);
  if (existing) return existing;
  const w: War = {
    id: newId(s, 'war'),
    nationId: n.id,
    startedDay: s.meta.day,
    level: 1,
    momentum: 0,
    casualties: 0,
    weariness: 0,
    authorized: false,
    talks: 0,
    blockade: false,
    coalition: [],
    spent: 0,
    withdrawBy: null,
    outcome: null,
    endedDay: null,
  };
  s.wars[w.id] = w;
  return w;
}

/** Our strength against theirs this week, roughly 0–150 each. */
export function balanceOfForces(s: GameState, w: War): { ours: number; theirs: number } {
  const d = s.defense;
  const p = profile(s, w.nationId);
  const dry = d.munitions < 10 ? -20 : 0;
  const ours = 25 + d.readiness * 0.45 + d.munitions * 0.15 + w.level * 12 + w.coalition.length * 6 + dry;
  const theirs = p.power * (w.blockade ? 0.85 : 1) * (p.nuclear && w.level >= 3 ? 1.15 : 1);
  return { ours, theirs };
}

function end(s: GameState, w: War, outcome: NonNullable<War['outcome']>, text: string): void {
  w.outcome = outcome;
  w.endedDay = s.meta.day;
  const n = s.nations[w.nationId];
  if (n) {
    n.atWar = false;
    n.tension = outcome === 'victory' ? 55 : 70;
    if (n.crisisId) closeCrisis(s, n.crisisId, outcome === 'victory' ? 'handled' : 'ended');
    n.crisisId = null;
  }
  log(s, 'world', text, { tags: ['world', 'war', outcome], refs: [w.id, w.nationId] });
  if (outcome === 'victory') {
    addStat(s, 'approval', 4);
    addStat(s, 'politicalCapital', 8);
    bump(s, L.crises, 15);
  } else if (outcome === 'withdrawal') {
    addStat(s, 'approval', w.momentum < 0 ? -3 : -1);
    s.powerBases.foreign = clamp(0, 100, s.powerBases.foreign - 8);
    bump(s, L.wars, 0.5);
  }
}

export function escalate(s: GameState, w: War): void {
  if (w.level >= 4) return;
  w.level = (w.level + 1) as WarLevel;
  w.momentum = clamp(-100, 100, w.momentum + 6);
  if (w.weariness < 35) addStat(s, 'approval', 1);
  if (w.level >= 3) addPolicy(s, { label: `${WAR.levelName[w.level]} in ${s.nations[w.nationId]?.name}`, growth: -0.25, inflation: 0.3, deficit: 0, lagDays: 30, durationDays: 365 });
  log(s, 'world', `You order the war in ${s.nations[w.nationId]?.name} escalated: ${WAR.levelName[w.level].toLowerCase()}.`, { tags: ['world', 'war', 'escalate'], refs: [w.id] });
}

export function deescalate(s: GameState, w: War): void {
  if (w.level <= 1) return;
  w.level = (w.level - 1) as WarLevel;
  w.weariness = clamp(0, 100, w.weariness - 6);
  for (const f of Object.values(s.factions)) if (f.partyId === s.meta.playerPartyId && f.ideology > 0.4) f.mood = clamp(-1, 1, f.mood - 0.05);
  log(s, 'world', `You scale the war in ${s.nations[w.nationId]?.name} back to ${WAR.levelName[w.level].toLowerCase()}.`, { tags: ['world', 'war', 'deescalate'], refs: [w.id] });
}

/** A vote in both chambers; Senate rules follow the filibuster. */
function congressVote(s: GameState, ideology: number, sponsor: string, drag: number, r: Rng, supermajority = false): boolean {
  const pack = getPack(s.meta.countryId);
  const fake: BillState = { id: 'war-vote', billId: 'war-vote', sponsorParty: sponsor, stage: 'house', introducedDay: s.meta.day, nextVoteDay: s.meta.day, whip: 0, deals: 0, memberWhip: [], memberDeals: [], votes: [], enactedDay: null };
  return s.legislature.chambers.every((ch) => {
    const filibuster = !supermajority && ch.id === pack.congress.filibusterChamber && !s.flags[FILIBUSTER_OFF];
    const needed = supermajority ? Math.ceil((ch.seats * 2) / 3) : filibuster ? pack.congress.cloture : Math.floor(ch.seats / 2) + 1;
    let yes: number;
    if (s.legislature.members.some((m) => m.chamber === ch.id)) yes = memberTally(s, fake, { ideology }, ch, r).yes;
    else yes = ch.byParty[sponsor] ?? 0;
    const otherSide = Object.entries(ch.byParty).filter(([p]) => p !== sponsor).reduce((a, [, n]) => a + n, 0);
    yes = Math.min(ch.seats, yes + Math.round(drag * otherSide));
    return yes >= needed;
  });
}

/** Asking Congress to authorise the war. */
export function seekAuthorization(s: GameState, w: War, r: Rng): boolean {
  const rally = clamp(0, 0.35, (40 - w.weariness) / 100 + (s.nations[w.nationId]?.stance === 'adversary' ? 0.15 : 0));
  const ok = congressVote(s, 0.15, s.meta.playerPartyId, rally, r);
  const name = s.nations[w.nationId]?.name;
  if (ok) {
    w.authorized = true;
    w.weariness = clamp(0, 100, w.weariness - 5);
    addStat(s, 'approval', 1);
    log(s, 'congress', `Congress passes an authorisation for the use of military force against ${name}.`, { tags: ['congress', 'war', 'authorised'], refs: [w.id] });
  } else {
    addStat(s, 'politicalCapital', -4);
    addStat(s, 'leadershipSecurity', -2);
    log(s, 'congress', `Congress votes down your request to authorise the war against ${name}.`, { tags: ['congress', 'war', 'refused'], refs: [w.id] });
  }
  return ok;
}

/** A war-powers resolution: pull out. Majorities pass it, the President vetoes, two-thirds override. */
export function warPowersVote(s: GameState, w: War, r: Rng): 'failed' | 'vetoed' | 'passed' {
  const gov = governingParty(s) ?? s.meta.playerPartyId;
  const opp = otherParty(s, gov);
  const drag = clamp(0, 0.6, w.weariness / 150 + w.casualties / 20000);
  const name = s.nations[w.nationId]?.name;
  const majority = congressVote(s, 0, opp, drag, r);
  if (!majority) {
    log(s, 'congress', `A war-powers resolution to withdraw from ${name} fails in Congress.`, { tags: ['congress', 'war', 'powers'], refs: [w.id] });
    return 'failed';
  }
  const override = s.meta.role !== 'head' || congressVote(s, 0, opp, drag + 0.1, r, true);
  if (!override) {
    addStat(s, 'approval', -1);
    log(s, 'congress', `Congress passes a resolution ordering the troops home from ${name}. You veto it, and the override falls short.`, { tags: ['congress', 'war', 'powers', 'veto'], refs: [w.id] });
    return 'vetoed';
  }
  w.withdrawBy = s.meta.day + WAR.withdrawDays;
  log(s, 'congress', `Congress orders American forces out of ${name} within ${WAR.withdrawDays} days.`, { tags: ['congress', 'war', 'powers', 'passed'], refs: [w.id] });
  return 'passed';
}

/** Asking allies to fight alongside. Returns the names of those who join. */
export function rallyCoalition(s: GameState, w: War, r: Rng): string[] {
  const joined: string[] = [];
  for (const n of Object.values(s.nations)) {
    if (n.id === w.nationId || w.coalition.includes(n.id) || (n.stance !== 'ally' && n.stance !== 'partner')) continue;
    const l = s.characters[n.leaderId];
    if (!l) continue;
    const p = clamp(0, 0.8, 0.1 + opinion(s, l.id, s.meta.playerId) * 0.6 + l.traits.hawkishness * 0.3 - w.weariness / 200);
    if (r.chance(p)) {
      w.coalition.push(n.id);
      joined.push(n.name);
      remember(l, s.meta.playerId, 'favour', s.meta.day, 0.3);
    } else if (r.chance(0.3)) {
      remember(l, s.meta.playerId, 'insulted', s.meta.day, 0.15);
    }
  }
  log(s, 'world', joined.length ? `${joined.join(', ')} ${joined.length === 1 ? 'joins' : 'join'} the coalition against ${s.nations[w.nationId]?.name}.` : `You ask the allies to join the fight. Every capital finds a reason to wait.`, {
    tags: ['world', 'war', 'coalition'],
    refs: [w.id],
  });
  return joined;
}

export function setBlockade(s: GameState, w: War, on: boolean): void {
  w.blockade = on;
  const n = s.nations[w.nationId];
  if (on) {
    addPolicy(s, { label: `Blockade of ${n?.name}`, growth: -0.05, inflation: 0.25, deficit: 0, lagDays: 14, durationDays: 180 });
    for (const o of Object.values(s.nations)) if (o.stance === 'neutral') o.tension = clamp(0, 100, o.tension + 5);
  }
  log(s, 'world', on ? `The Navy closes the sea lanes to ${n?.name}. Shipping insurers triple their rates overnight.` : `You lift the blockade of ${n?.name}.`, { tags: ['world', 'war', 'blockade'], refs: [w.id] });
}

/** Quiet talks through a third country. Progress, and a risk of it leaking. */
export function backchannel(s: GameState, w: War, r: Rng): void {
  const l = s.characters[s.nations[w.nationId]?.leaderId ?? ''];
  const gain = 10 + (l ? l.traits.pragmatism * 20 : 10) + Math.max(0, -w.momentum / 10);
  w.talks = clamp(0, 100, w.talks + gain);
  if (r.chance(0.2)) {
    addStat(s, 'approval', -1);
    for (const f of Object.values(s.factions)) if (f.partyId === s.meta.playerPartyId && f.ideology > 0.4) f.mood = clamp(-1, 1, f.mood - 0.1);
    log(s, 'world', `Word leaks that your envoys are meeting ${s.nations[w.nationId]?.name}'s people in a third country. The hawks are furious.`, { tags: ['world', 'war', 'talks', 'leak'], refs: [w.id] });
  } else {
    log(s, 'world', `Your envoy comes back from a quiet meeting abroad with something to work with.`, { tags: ['world', 'war', 'talks'], refs: [w.id] });
  }
}

/** Chance a ceasefire bid succeeds now. */
export function ceasefireChance(s: GameState, w: War): number {
  return clamp(0.05, 0.95, 0.2 + w.talks / 180 + w.momentum / 250 + w.weariness / 400);
}

export function seekPeace(s: GameState, w: War, r: Rng): boolean {
  const name = s.nations[w.nationId]?.name ?? 'the enemy';
  if (r.chance(ceasefireChance(s, w))) {
    if (w.momentum >= 40) end(s, w, 'victory', `${name} accepts American terms. The war ends on your conditions.`);
    else end(s, w, 'ceasefire', `A ceasefire with ${name} takes hold along the current lines.`);
    return true;
  }
  w.talks = clamp(0, 100, w.talks - 10);
  addStat(s, 'politicalCapital', -2);
  log(s, 'world', `${name} rejects your ceasefire offer. The fighting goes on.`, { tags: ['world', 'war', 'talks', 'rejected'], refs: [w.id] });
  return false;
}

export function withdraw(s: GameState, w: War): void {
  end(s, w, 'withdrawal', `The last American units leave the fight with ${s.nations[w.nationId]?.name}. Nobody calls it a victory.`);
}

/** Controlling the coverage: it works, and it costs. */
export function censorCoverage(s: GameState, w: War): void {
  w.weariness = clamp(0, 100, w.weariness - 15);
  s.regime.pressFreedom = clamp(0, 100, s.regime.pressFreedom - 8);
  addFact(s, { subjectId: s.meta.playerId, kind: 'pressIntimidation', summary: 'the orders keeping casualty figures and coffins off the news', severity: 0.5, evidence: 0.5, knownBy: [], implicates: [s.meta.playerId] });
  log(s, 'world', 'The Pentagon stops releasing casualty figures and bars cameras from Dover.', { tags: ['world', 'war', 'censor', 'dark'], refs: [w.id] });
}

/** Weekly: the fighting. Monthly: the bill and the war-powers clock. */
export function tickWars(s: GameState, r: Rng, monday: boolean, firstOfMonth: boolean): void {
  for (const w of openWars(s)) {
    const n = s.nations[w.nationId];
    if (!n || !n.atWar) {
      end(s, w, 'ceasefire', `The war with ${n?.name ?? 'the enemy'} ends.`);
      continue;
    }
    if (w.withdrawBy !== null && s.meta.day >= w.withdrawBy) {
      withdraw(s, w);
      continue;
    }
    if (monday) {
      const { ours, theirs } = balanceOfForces(s, w);
      w.momentum = clamp(-100, 100, w.momentum + (ours - theirs) * 0.08 + r.normal(0, 3));
      s.defense.munitions = clamp(0, 100, s.defense.munitions - w.level * 1.2);
      const dead = Math.round(w.level * w.level * r.range(0.5, 4) * (theirs > ours ? 1.4 : 1));
      w.casualties += dead;
      w.weariness = clamp(0, 100, w.weariness + 0.25 * w.level + dead * 0.03 - (w.authorized ? 0.15 : 0));
      const weeks = (s.meta.day - w.startedDay) / 7;
      const rally = weeks < 6 ? 0.25 * w.level : 0;
      addStat(s, 'approval', rally - w.weariness / 160);
      if (w.momentum >= 85 && r.chance(0.5)) {
        end(s, w, 'victory', `${n.name}'s government sues for peace on American terms.`);
        continue;
      }
      if (w.momentum <= -75 && w.weariness > 60 && r.chance(0.25)) {
        end(s, w, 'stalemate', `With no way forward and the country exhausted, the war with ${n.name} grinds to a halt along the old lines.`);
        addStat(s, 'approval', -3);
        continue;
      }
    }
    if (firstOfMonth) {
      const cost = WAR.monthlyCost[w.level];
      w.spent += cost;
      addStat(s, 'treasury', -cost);
      const days = s.meta.day - w.startedDay;
      if (!w.authorized && days >= WAR.powersDays && w.withdrawBy === null && r.chance(0.35)) warPowersVote(s, w, r);
    }
  }
}
