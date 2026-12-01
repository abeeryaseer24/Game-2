import { describe, expect, it } from 'vitest';
import { checkCondition } from '../../src/engine/conditions';
import { applyEffects } from '../../src/engine/effects';
import { rng } from '../../src/engine/rng';
import { makeState, person } from '../helpers';

function ctx(s: ReturnType<typeof makeState>, cast: Record<string, string> = {}) {
  return { r: rng(s.meta.rng), cast };
}

describe('effects', () => {
  it('clamps stats to their ranges', () => {
    const s = makeState();
    applyEffects(s, [{ stat: 'approval', delta: 500 }, { stat: 'politicalCapital', delta: -999 }], ctx(s));
    expect(s.stats.approval).toBe(100);
    expect(s.stats.politicalCapital).toBe(-50);
  });

  it('writes memory into the character bound to a cast role', () => {
    const s = makeState('t', [person('min')]);
    applyEffects(s, [{ memory: 'humiliated', who: '@minister', about: '$player' }], ctx(s, { minister: 'min' }));
    expect(s.characters.min!.memory).toEqual([
      { about: 'me', kind: 'humiliated', weight: -0.6, day: 0, halfLife: 900 },
    ]);
  });

  it('accumulates flags with add and overwrites with set', () => {
    const s = makeState();
    applyEffects(s, [{ flag: 'x', add: 2 }, { flag: 'x', add: 3 }, { flag: 'y', set: true }], ctx(s));
    expect(s.flags).toEqual({ x: 5, y: true });
  });

  it('creates facts with resolved refs and binds them for later effects', () => {
    const s = makeState('t', [person('donor')]);
    const c = ctx(s, { donor: 'donor' });
    applyEffects(
      s,
      [{ fact: { subjectId: '$player', kind: 'bribe', summary: 'a gift', severity: 0.6, evidence: 0.4, knownBy: ['@donor'], implicates: ['$player', '@donor'] }, bindAs: 'bribe' }],
      c,
    );
    const f = s.facts[c.cast.bribe!]!;
    expect(f.subjectId).toBe('me');
    expect(f.knownBy).toEqual(['donor']);
    expect(f.implicates).toEqual(['me', 'donor']);
  });

  it('renders cast names into log effects', () => {
    const s = makeState('t', [person('min', { name: 'Ruth Calder' })]);
    applyEffects(s, [{ log: '{minister.name} leaves the room.' }], ctx(s, { minister: 'min' }));
    expect(s.history.at(-1)!.text).toBe('Ruth Calder leaves the room.');
  });
});

describe('conditions', () => {
  it('treats an unresolvable ref as false', () => {
    const s = makeState();
    expect(checkCondition(s, { alive: '@ghost' }, {})).toBe(false);
  });
  it('handles empty all/any', () => {
    const s = makeState();
    expect(checkCondition(s, { all: [] }, {})).toBe(true);
    expect(checkCondition(s, { any: [] }, {})).toBe(false);
    expect(checkCondition(s, undefined, {})).toBe(true);
  });
  it('checks stats, flags, role and alive', () => {
    const s = makeState('t', [person('gone', { status: 'dead' })]);
    s.flags.n = 4;
    expect(checkCondition(s, { stat: 'approval', gt: 40, lt: 60 }, {})).toBe(true);
    expect(checkCondition(s, { flag: 'n', gte: 4 }, {})).toBe(true);
    expect(checkCondition(s, { flag: 'missing', eq: false }, {})).toBe(true);
    expect(checkCondition(s, { role: ['opposition'] }, {})).toBe(false);
    expect(checkCondition(s, { alive: 'gone' }, {})).toBe(false);
    expect(checkCondition(s, { not: { alive: '$player' } }, {})).toBe(false);
  });
});
