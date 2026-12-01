import { describe, expect, it } from 'vitest';
import { addFact } from '../../src/engine/facts';
import { rng, type Rng } from '../../src/engine/rng';
import { breakScandal, coverUp, tickScandals } from '../../src/engine/scandals';
import type { GameState } from '../../src/engine/types';
import { makeState, person } from '../helpers';

function fact(s: GameState, severity: number, evidence: number) {
  return addFact(s, { subjectId: 'me', kind: 'graft', summary: 'the harbour contract', severity, evidence, knownBy: [], implicates: ['me'] });
}

function runDays(s: GameState, r: Rng, days: number, each?: (day: number) => void) {
  for (let i = 0; i < days; i++) {
    s.meta.day += 1;
    tickScandals(s, r);
    each?.(s.meta.day);
  }
}

describe('scandals', () => {
  it('a severe, well-evidenced scandal walks all the way to charges', () => {
    const s = makeState();
    const r = rng(s.meta.rng);
    const sc = breakScandal(s, fact(s, 0.9, 0.9), r);
    const stages = new Set<string>([sc.stage]);
    runDays(s, r, 200, () => stages.add(sc.stage));
    expect([...stages]).toEqual(['rumour', 'story', 'investigation', 'hearings', 'resolved']);
    expect(sc.outcome).toBe('charged');
    expect(s.flags[`charged:${sc.id}`]).toBe(true);
    expect(s.stats.approval).toBeLessThan(50);
  });

  it('a thin rumour fizzles', () => {
    const s = makeState();
    const r = rng(s.meta.rng);
    const sc = breakScandal(s, fact(s, 0.2, 0.1), r);
    runDays(s, r, 120);
    expect(sc.outcome).toBe('fizzled');
  });

  it('a middling story does not hang open forever', () => {
    const s = makeState();
    const r = rng(s.meta.rng);
    const sc = breakScandal(s, fact(s, 0.5, 0.5), r);
    runDays(s, r, 400);
    expect(sc.stage).toBe('resolved');
  });

  it('a cover-up cools things now and burns hotter when it leaks', () => {
    const control = makeState('c', [person('fixer')]);
    const covered = makeState('c', [person('fixer')]);
    const rc = rng(control.meta.rng);
    const rv = rng(covered.meta.rng);
    const a = breakScandal(control, fact(control, 0.6, 0.5), rc);
    const b = breakScandal(covered, fact(covered, 0.6, 0.5), rv);
    runDays(control, rc, 5);
    runDays(covered, rv, 5);
    const buried = coverUp(covered, b.id, ['fixer'], rv);
    expect(b.heat).toBeLessThan(a.heat);
    expect(buried.implicates).toEqual(['me', 'fixer']);
    runDays(control, rc, 10);
    runDays(covered, rv, 10);
    breakScandal(covered, buried, rv);
    expect(b.heat).toBeGreaterThan(a.heat);
    expect(b.evidence).toBeGreaterThan(a.evidence);
  });

  it('a cover-up surfacing after the affair closed opens a second scandal', () => {
    const s = makeState('t', [person('fixer')]);
    const r = rng(s.meta.rng);
    const sc = breakScandal(s, fact(s, 0.3, 0.2), r);
    const buried = coverUp(s, sc.id, ['fixer'], r);
    runDays(s, r, 200);
    expect(sc.stage).toBe('resolved');
    const second = breakScandal(s, buried, r);
    expect(second.id).not.toBe(sc.id);
    expect(Object.keys(s.scandals)).toHaveLength(2);
  });
});
