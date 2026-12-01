/** Serializable conditions: safe to store inside GameState (queue items). */
import { opinion } from './memory';
import type { Condition, GameState, Ref } from './types';

export type Cast = Record<string, string>;

export function resolveRef(s: GameState, ref: Ref, cast: Cast): string | null {
  if (ref === '$player') return s.meta.playerId;
  if (ref.startsWith('@')) return cast[ref.slice(1)] ?? null;
  return ref;
}

export function checkCondition(s: GameState, c: Condition | undefined, cast: Cast): boolean {
  if (!c) return true;
  if ('all' in c) return c.all.every((x) => checkCondition(s, x, cast));
  if ('any' in c) return c.any.some((x) => checkCondition(s, x, cast));
  if ('not' in c) return !checkCondition(s, c.not, cast);
  if ('flag' in c) {
    const v = s.flags[c.flag];
    if (c.eq !== undefined) return (v ?? false) === c.eq;
    if (c.gte !== undefined) return typeof v === 'number' && v >= c.gte;
    return v !== undefined && v !== false && v !== 0;
  }
  if ('stat' in c) {
    const v = s.stats[c.stat];
    return (c.lt === undefined || v < c.lt) && (c.gt === undefined || v > c.gt);
  }
  if ('alive' in c) {
    const id = resolveRef(s, c.alive, cast);
    return id !== null && s.characters[id]?.status === 'active';
  }
  if ('opinion' in c) {
    const from = resolveRef(s, c.opinion.from, cast);
    const about = resolveRef(s, c.opinion.about, cast);
    if (!from || !about || !s.characters[from] || !s.characters[about]) return false;
    const o = opinion(s, from, about);
    return (c.lt === undefined || o < c.lt) && (c.gt === undefined || o > c.gt);
  }
  if ('factPublic' in c) {
    const id = resolveRef(s, c.factPublic, cast);
    const f = id ? s.facts[id] : undefined;
    return f !== undefined && f.public === c.eq;
  }
  if ('role' in c) return c.role.includes(s.meta.role);
  if ('regime' in c) return c.regime.includes(s.regime.type);
  return false;
}
