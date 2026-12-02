/**
 * Crises: disasters, failures and standoffs that cost something every day
 * until they end. A responsible minister's competence and the player's
 * choices move the response; the ending is judged handled or botched.
 */
import { crisisOpened } from './electorate';
import { requestAid } from './governors';
import { addPolicy } from './economy';
import { addStat } from './effects';
import { addFact } from './facts';
import { newId } from './ids';
import { bump, L } from './legacy';
import { log } from './log';
import { clamp } from './memory';
import { getPack } from './pack';
import type { Rng } from './rng';
import { castRoles, findStorylet, fireStorylet, isEligibleQueued } from './storylets';
import type { Crisis, CrisisSpec, GameState, Stats } from './types';

export function openCrisis(s: GameState, spec: CrisisSpec, ministerId: string | null, r: Rng): Crisis {
  const c: Crisis = {
    id: newId(s, 'crisis'),
    kind: spec.kind,
    title: spec.title,
    severity: spec.severity,
    startedDay: s.meta.day,
    endsDay: spec.days ? s.meta.day + r.int(spec.days[0], spec.days[1]) : null,
    response: spec.response ?? 0.35,
    daily: spec.daily,
    ministerId,
    checkInEvery: spec.checkInEvery ?? 0,
    checkInStorylet: spec.checkInStorylet ?? null,
    nextCheckIn: s.meta.day + (spec.checkInEvery ?? 0),
    outcome: null,
  };
  s.crises[c.id] = c;
  if (spec.growthHit) {
    const days = spec.days ? spec.days[1] : 60;
    addPolicy(s, { label: spec.title, growth: -spec.growthHit, inflation: spec.growthHit * 0.2, deficit: spec.growthHit * 40, lagDays: 7, durationDays: days });
  }
  log(s, 'crisis', spec.title, { tags: ['crisis', spec.kind], refs: [c.id] });
  crisisOpened(s, spec.kind, spec.severity);
  requestAid(s, spec.kind, c.id, r);
  return c;
}

export function openCrises(s: GameState): Crisis[] {
  return Object.values(s.crises).filter((c) => c.outcome === null);
}

export function closeCrisis(s: GameState, id: string, outcome: NonNullable<Crisis['outcome']>): void {
  const c = s.crises[id];
  if (!c || c.outcome) return;
  c.outcome = outcome;
  const minister = c.ministerId ? s.characters[c.ministerId] : undefined;
  if (s.meta.role !== 'head' && c.kind !== 'shutdown') {
    // In opposition a government failure is your gain, and its success costs you a little.
    addStat(s, 'approval', outcome === 'botched' ? 2 * c.severity : outcome === 'handled' ? -0.5 * c.severity : 0);
    log(s, 'crisis', outcome === 'botched' ? `${c.title}: the government's response is being called a failure.` : `${c.title} is over.`, { tags: ['crisis', outcome], refs: [c.id] });
    return;
  }
  if (outcome === 'handled') bump(s, L.crises, 8 * c.severity);
  if (outcome === 'botched') bump(s, L.crises, -10 * c.severity);
  if (outcome === 'handled') {
    addStat(s, 'approval', 2 * c.severity);
    log(s, 'crisis', `The worst of it is over: ${c.title}. The response is being called a success.`, { tags: ['crisis', 'handled'], refs: [c.id] });
  } else if (outcome === 'botched') {
    addStat(s, 'approval', -4 * c.severity);
    addStat(s, 'stability', -3 * c.severity);
    log(s, 'crisis', `${c.title}: the response is being called a failure, and the questions are only starting.`, { tags: ['crisis', 'botched'], refs: [c.id] });
    addFact(s, {
      subjectId: minister?.id ?? s.meta.playerId,
      kind: 'botchedResponse',
      summary: `the internal memos on the failed response to ${c.title.toLowerCase()}`,
      severity: 0.35 + 0.4 * c.severity,
      evidence: 0.55,
      knownBy: Object.values(s.characters)
        .filter((x) => x.kind === 'official' && x.status === 'active')
        .map((x) => x.id),
      implicates: minister ? [minister.id, s.meta.playerId] : [s.meta.playerId],
    });
  } else {
    log(s, 'crisis', `${c.title} is over.`, { tags: ['crisis', 'ended'], refs: [c.id] });
  }
}

export function nudgeResponse(s: GameState, id: string, delta: number): void {
  const c = s.crises[id];
  if (c && !c.outcome) c.response = clamp(0, 1, c.response + delta);
}

export function tickCrises(s: GameState, r: Rng): void {
  const library = getPack(s.meta.countryId).storylets;
  for (const c of openCrises(s)) {
    const minister = c.ministerId ? s.characters[c.ministerId] : undefined;
    const competence = minister && minister.status === 'active' ? minister.traits.competence : 0.4;
    c.response = clamp(0, 1, c.response + (competence - 0.5) * 0.012);
    // Disasters cost half as much day to day as standoffs: the drama is in the decisions, not the drain.
    const weight = c.severity * (1 - 0.7 * c.response) * (c.kind === 'shutdown' || c.kind === 'war' ? 1 : 0.5);
    // The government owns a disaster; an opposition leader only pays for standoffs they are part of.
    const owns = s.meta.role === 'head' || c.kind === 'shutdown';
    if (owns) for (const [stat, v] of Object.entries(c.daily) as [keyof Stats, number][]) addStat(s, stat, v * weight);

    if (c.endsDay !== null && s.meta.day >= c.endsDay) {
      closeCrisis(s, c.id, c.response >= 0.5 ? 'handled' : 'botched');
      continue;
    }
    if (c.checkInStorylet && c.checkInEvery > 0 && s.meta.day >= c.nextCheckIn) {
      c.nextCheckIn = s.meta.day + c.checkInEvery;
      const st = findStorylet(library, c.checkInStorylet);
      if (st && isEligibleQueued(s, st) && !s.pending.some((p) => p.cast.crisis === c.id)) {
        const preset: Record<string, string> = { crisis: c.id };
        if (c.ministerId && s.characters[c.ministerId]?.status === 'active') preset.minister = c.ministerId;
        const cast = castRoles(s, st, r, preset);
        if (cast) fireStorylet(s, st, cast, r);
      }
    }
  }
}

/** Seasonal hazards and sudden failures: storylets that can fire on any day in their months. */
export function rollHazards(s: GameState, r: Rng): void {
  const pack = getPack(s.meta.countryId);
  const month = Number(s.meta.date.slice(5, 7));
  for (const h of pack.hazards) {
    if (!h.months.includes(month)) continue;
    const last = s.lastFired[h.storylet];
    if (last !== undefined && s.meta.day - last < h.cooldownDays) continue;
    if (!r.chance(h.dailyChance)) continue;
    const st = findStorylet(pack.storylets, h.storylet);
    if (!st || !isEligibleQueued(s, st)) continue;
    const cast = castRoles(s, st, r);
    if (cast) fireStorylet(s, st, cast, r);
    return; // at most one disaster a day
  }
}

export function ministerFor(s: GameState, postIncludes: string): string | null {
  const gov = Object.values(s.characters).find(
    (c) => c.status === 'active' && c.kind === 'minister' && c.post?.includes(postIncludes) && s.parties[c.partyId ?? '']?.inGovernment,
  );
  return gov?.id ?? null;
}
