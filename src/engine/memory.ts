/**
 * Memory ledgers. Opinion of someone = a trait/ideology baseline plus the sum
 * of decayed ledger entries. Humiliation and betrayal have very long
 * half-lives: that is the grudge.
 */
import type { Character, GameState, MemoryEntry, MemoryKind } from './types';

export const MEMORY_DEFAULTS: Record<MemoryKind, { weight: number; halfLife: number }> = {
  complimented: { weight: 0.15, halfLife: 45 },
  favour: { weight: 0.3, halfLife: 180 },
  promoted: { weight: 0.5, halfLife: 240 },
  promiseKept: { weight: 0.3, halfLife: 300 },
  insulted: { weight: -0.25, halfLife: 200 },
  threatened: { weight: -0.3, halfLife: 400 },
  humiliated: { weight: -0.6, halfLife: 900 },
  promiseBroken: { weight: -0.5, halfLife: 1000 },
  sacked: { weight: -0.7, halfLife: 1200 },
  betrayed: { weight: -0.8, halfLife: 1500 },
};

const PRUNE_BELOW = 0.02;

export const clamp = (lo: number, hi: number, x: number) => Math.min(hi, Math.max(lo, x));

export function remember(c: Character, about: string, kind: MemoryKind, day: number, scale = 1): void {
  const d = MEMORY_DEFAULTS[kind];
  c.memory.push({ about, kind, weight: d.weight * scale, day, halfLife: d.halfLife });
}

export function decayedWeight(e: MemoryEntry, day: number): number {
  const age = Math.max(0, day - e.day);
  return e.weight * Math.pow(0.5, age / e.halfLife);
}

export function baseline(from: Character, about: Character): number {
  const sameParty = from.partyId !== null && from.partyId === about.partyId;
  let b = 0.4 * (1 - Math.abs(from.ideology - about.ideology) / 2) - 0.2;
  if (sameParty) b += 0.1 + 0.3 * (from.traits.loyalty - 0.5);
  return b;
}

export function opinion(s: GameState, fromId: string, aboutId: string): number {
  const from = s.characters[fromId];
  const about = s.characters[aboutId];
  if (!from || !about) return 0;
  let sum = baseline(from, about);
  for (const e of from.memory) if (e.about === aboutId) sum += decayedWeight(e, s.meta.day);
  return clamp(-1, 1, sum);
}

export function pruneMemory(c: Character, day: number): void {
  c.memory = c.memory.filter((e) => Math.abs(decayedWeight(e, day)) >= PRUNE_BELOW);
}

/** A successor takes over a fraction of the predecessor's grudges and debts. */
export function inheritLedger(from: Character, to: Character, fraction: number): void {
  if (fraction <= 0) return;
  for (const e of from.memory) to.memory.push({ ...e, weight: e.weight * fraction });
}
