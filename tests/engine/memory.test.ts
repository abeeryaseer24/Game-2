import { describe, expect, it } from 'vitest';
import { decayedWeight, inheritLedger, MEMORY_DEFAULTS, opinion, pruneMemory, remember } from '../../src/engine/memory';
import { makeState, person } from '../helpers';

describe('memory ledger', () => {
  it('halves a humiliation after its half-life', () => {
    const c = person('a');
    remember(c, 'me', 'humiliated', 0);
    expect(decayedWeight(c.memory[0]!, 900)).toBeCloseTo(-0.3, 6);
    expect(MEMORY_DEFAULTS.humiliated.weight).toBe(-0.6);
  });

  it('forgets compliments but holds grudges', () => {
    const c = person('a');
    remember(c, 'me', 'complimented', 0);
    remember(c, 'me', 'humiliated', 0);
    const [compliment, humiliation] = c.memory;
    expect(decayedWeight(compliment!, 365)).toBeLessThan(0.001);
    expect(decayedWeight(humiliation!, 365)).toBeLessThan(-0.4);
  });

  it('clamps opinion to [-1, 1]', () => {
    const s = makeState('t', [person('a')]);
    const a = s.characters.a!;
    for (let i = 0; i < 10; i++) remember(a, 'me', 'betrayed', 0);
    expect(opinion(s, 'a', 'me')).toBe(-1);
    a.memory = [];
    for (let i = 0; i < 10; i++) remember(a, 'me', 'promoted', 0);
    expect(opinion(s, 'a', 'me')).toBe(1);
  });

  it('gives a same-party loyalist a warmer baseline than a rival-party member', () => {
    const s = makeState('t', [
      person('ally', { traits: { loyalty: 0.9 } as never }),
      person('foe', { partyId: 'red', ideology: 0.9 }),
    ]);
    expect(opinion(s, 'ally', 'me')).toBeGreaterThan(opinion(s, 'foe', 'me'));
  });

  it('inherits a scaled ledger', () => {
    const a = person('a');
    const b = person('b');
    remember(a, 'me', 'humiliated', 10);
    inheritLedger(a, b, 0.5);
    expect(b.memory).toHaveLength(1);
    expect(b.memory[0]!.weight).toBeCloseTo(-0.3);
    expect(b.memory[0]!.day).toBe(10);
    const c = person('c');
    inheritLedger(a, c, 0);
    expect(c.memory).toHaveLength(0);
  });

  it('prunes only faded entries', () => {
    const c = person('a');
    remember(c, 'me', 'complimented', 0);
    remember(c, 'me', 'betrayed', 0);
    pruneMemory(c, 400);
    expect(c.memory.map((m) => m.kind)).toEqual(['betrayed']);
  });
});
