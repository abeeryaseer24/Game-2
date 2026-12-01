/**
 * The delayed-consequence queue. Items are rolled into a fire day when
 * scheduled and re-checked against the world when they fire: a witness who
 * has since died tells nobody.
 */
import { checkCondition } from './conditions';
import { applyEffects } from './effects';
import { newId } from './ids';
import type { Rng } from './rng';
import { castRoles, findStorylet, fireStorylet, isEligibleQueued, type Storylet } from './storylets';
import type { Condition, Effect, GameState } from './types';

export interface SchedulePayload {
  storylet?: string | undefined;
  effects?: Effect[] | undefined;
  when?: Condition | undefined;
}

export function scheduleItem(
  s: GameState,
  inDays: [number, number],
  payload: SchedulePayload,
  cast: Record<string, string>,
  r: Rng,
): void {
  const lo = Math.max(1, inDays[0]);
  const hi = Math.max(lo, inDays[1]);
  s.queue.push({
    id: newId(s, 'queued'),
    fireDay: s.meta.day + r.int(lo, hi),
    cast,
    ...(payload.when ? { when: payload.when } : {}),
    ...(payload.storylet ? { storylet: payload.storylet } : {}),
    ...(payload.effects ? { effects: payload.effects } : {}),
  });
}

/** Every character named in the cast must still be active; facts and outlets pass through. */
function castStillPresent(s: GameState, cast: Record<string, string>): boolean {
  return Object.values(cast).every((id) => {
    const c = s.characters[id];
    return !c || c.status === 'active';
  });
}

export function fireQueue(s: GameState, r: Rng, library: readonly Storylet[]): void {
  const due = s.queue.filter((q) => q.fireDay <= s.meta.day);
  if (due.length === 0) return;
  s.queue = s.queue.filter((q) => q.fireDay > s.meta.day);
  for (const item of due) {
    if (!castStillPresent(s, item.cast)) continue;
    if (!checkCondition(s, item.when, item.cast)) continue;
    if (item.effects) applyEffects(s, item.effects, { r, cast: { ...item.cast } });
    if (!item.storylet) continue;
    const st = findStorylet(library, item.storylet);
    if (!st || !isEligibleQueued(s, st)) continue;
    const cast = castRoles(s, st, r, item.cast);
    if (cast) fireStorylet(s, st, cast, r);
  }
}
