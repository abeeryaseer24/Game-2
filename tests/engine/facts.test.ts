import { describe, expect, it } from 'vitest';
import { addFact, leakProbability, rollLeaks } from '../../src/engine/facts';
import { remember } from '../../src/engine/memory';
import { rng } from '../../src/engine/rng';
import { makeState, person } from '../helpers';

const spec = (knownBy: string[], implicates: string[] = []) => ({
  subjectId: 'me',
  kind: 'affair',
  summary: 'the private life of the leader',
  severity: 0.7,
  evidence: 0.8,
  knownBy,
  implicates,
});

describe('leaks', () => {
  it('a holder who likes the subject never leaks', () => {
    const s = makeState('t', [person('ally', { traits: { loyalty: 1 } as never })]);
    remember(s.characters.ally!, 'me', 'promoted', 0);
    const f = addFact(s, spec(['ally']));
    expect(leakProbability(s, s.characters.ally!, f)).toBe(0);
  });

  it('being implicated makes a holder more careful', () => {
    const s = makeState('t', [person('a'), person('b')]);
    remember(s.characters.a!, 'me', 'humiliated', 0);
    remember(s.characters.b!, 'me', 'humiliated', 0);
    const f = addFact(s, spec(['a', 'b'], ['b']));
    expect(leakProbability(s, s.characters.b!, f)).toBeLessThan(leakProbability(s, s.characters.a!, f));
  });

  it('a humiliated holder with good evidence eventually talks', () => {
    const s = makeState('leak-1', [person('a')]);
    remember(s.characters.a!, 'me', 'humiliated', 0);
    remember(s.characters.a!, 'me', 'betrayed', 0);
    const f = addFact(s, spec(['a']));
    const r = rng(s.meta.rng);
    let day = 0;
    while (!f.public && day < 400) {
      s.meta.day = ++day;
      rollLeaks(s, r);
    }
    expect(f.public).toBe(true);
    expect(Object.values(s.scandals)).toHaveLength(1);
  });

  it('detained and dead holders never leak', () => {
    const s = makeState('t', [person('a', { status: 'detained' }), person('b', { status: 'dead' })]);
    for (const id of ['a', 'b']) remember(s.characters[id]!, 'me', 'betrayed', 0);
    const f = addFact(s, spec(['a', 'b']));
    expect(leakProbability(s, s.characters.a!, f)).toBe(0);
    expect(leakProbability(s, s.characters.b!, f)).toBe(0);
  });

  it('journalists have a professional motive', () => {
    const s = makeState('t', [person('j', { kind: 'journalist', partyId: null })]);
    remember(s.characters.j!, 'me', 'complimented', 0);
    const f = addFact(s, spec(['j']));
    expect(leakProbability(s, s.characters.j!, f)).toBeGreaterThan(0);
  });
});
