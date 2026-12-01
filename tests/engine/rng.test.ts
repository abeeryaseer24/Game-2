import { describe, expect, it } from 'vitest';
import { rng, seedRng } from '../../src/engine/rng';

describe('rng', () => {
  it('replays the same sequence for the same seed', () => {
    const a = rng(seedRng('alpha'));
    const b = rng(seedRng('alpha'));
    for (let i = 0; i < 1000; i++) expect(a.float()).toBe(b.float());
  });

  it('diverges for different seeds', () => {
    const a = rng(seedRng('alpha'));
    const b = rng(seedRng('beta'));
    const same = Array.from({ length: 50 }, () => a.float() === b.float()).filter(Boolean).length;
    expect(same).toBeLessThan(3);
  });

  it('int is inclusive and stays in range', () => {
    const r = rng(seedRng('dice'));
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) seen.add(r.int(1, 6));
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('weighted never returns a zero-weight item', () => {
    const r = rng(seedRng('w'));
    for (let i = 0; i < 500; i++) {
      expect(r.weighted(['a', 'b', 'c'], (x) => (x === 'b' ? 0 : 1))).not.toBe('b');
    }
    expect(r.weighted(['a'], () => 0)).toBeUndefined();
  });

  it('a copied state continues identically', () => {
    const state = seedRng('copy');
    const r = rng(state);
    for (let i = 0; i < 37; i++) r.float();
    const copy = JSON.parse(JSON.stringify(state));
    const r2 = rng(copy);
    for (let i = 0; i < 100; i++) expect(r.float()).toBe(r2.float());
  });

  it('float is in [0, 1)', () => {
    const r = rng(seedRng('range'));
    for (let i = 0; i < 5000; i++) {
      const f = r.float();
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThan(1);
    }
  });
});
