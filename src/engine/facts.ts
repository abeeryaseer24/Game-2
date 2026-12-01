/**
 * Facts are things that are true and could hurt someone. Holders may leak
 * them when motive (grudge, ambition, the job) outweighs the risk to
 * themselves.
 */
import { newId } from './ids';
import { opinion } from './memory';
import type { Rng } from './rng';
import { breakScandal } from './scandals';
import type { Character, Fact, FactSpec, GameState } from './types';

export const LEAK_BASE = 0.01;

export function addFact(s: GameState, spec: FactSpec): Fact {
  const f: Fact = {
    id: newId(s, 'fact'),
    subjectId: spec.subjectId,
    kind: spec.kind,
    summary: spec.summary,
    severity: spec.severity,
    evidence: spec.evidence,
    knownBy: [...new Set(spec.knownBy)],
    implicates: [...new Set(spec.implicates)],
    public: false,
    createdDay: s.meta.day,
    linkedScandalId: spec.linkedScandalId ?? null,
  };
  s.facts[f.id] = f;
  return f;
}

export function learn(s: GameState, factId: string, charId: string): void {
  const f = s.facts[factId];
  if (f && !f.knownBy.includes(charId)) f.knownBy.push(charId);
}

export function knownFactsAbout(s: GameState, subjectId: string, knowerId?: string): Fact[] {
  return Object.values(s.facts).filter(
    (f) => f.subjectId === subjectId && (knowerId === undefined || f.knownBy.includes(knowerId)),
  );
}

export function leakMotive(s: GameState, holder: Character, fact: Fact): number {
  let m = Math.max(0, -opinion(s, holder.id, fact.subjectId));
  if (holder.kind === 'journalist') m += 0.5;
  if (holder.goal.kind === 'becomeLeader' && fact.subjectId === s.meta.playerId) m += 0.3;
  return m;
}

export function leakProbability(s: GameState, holder: Character, fact: Fact): number {
  if (holder.status !== 'active' || holder.id === fact.subjectId || holder.id === s.meta.playerId) return 0;
  const motive = leakMotive(s, holder, fact);
  if (motive <= 0) return 0;
  const risk = fact.implicates.includes(holder.id) ? 0.8 : 0.2;
  return LEAK_BASE * motive * (0.5 + fact.severity) * (0.3 + 0.7 * fact.evidence) * (1 - risk);
}

export function rollLeaks(s: GameState, r: Rng): Fact[] {
  const leaked: Fact[] = [];
  for (const f of Object.values(s.facts)) {
    if (f.public) continue;
    for (const holderId of f.knownBy) {
      const holder = s.characters[holderId];
      if (!holder) continue;
      if (r.chance(leakProbability(s, holder, f))) {
        breakScandal(s, f, r, holderId);
        leaked.push(f);
        break;
      }
    }
  }
  return leaked;
}
