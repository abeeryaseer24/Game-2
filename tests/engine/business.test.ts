import { beforeAll, describe, expect, it } from 'vitest';
import { ensureActions, performAction } from '../../src/engine/actions';
import { tickBusinessMonthly } from '../../src/engine/business';
import { remember } from '../../src/engine/memory';
import { rng } from '../../src/engine/rng';
import type { GameState } from '../../src/engine/types';
import { makeState, person } from '../helpers';

beforeAll(ensureActions);

function world(seed = 'biz'): GameState {
  const s = makeState(seed, [
    person('ty-a', { kind: 'tycoon', partyId: null, name: 'Silas Varn' }),
    person('ty-b', { kind: 'tycoon', partyId: null, name: 'Ada Linden' }),
  ]);
  s.companies = {
    a: { id: 'a', name: 'Halcyon Motors', sector: 'tech', ownerId: 'ty-a', value: 900, lean: 0.3, status: 'private', outletIds: ['paper'] },
    b: { id: 'b', name: 'Linden Capital', sector: 'finance', ownerId: 'ty-b', value: 60, lean: -0.6, status: 'private', outletIds: [] },
  };
  return s;
}

const love = (s: GameState, id: string) => {
  for (let i = 0; i < 3; i++) remember(s.characters[id]!, 'me', 'promoted', 0);
};
const hate = (s: GameState, id: string) => {
  for (let i = 0; i < 2; i++) remember(s.characters[id]!, 'me', 'betrayed', 0);
};

describe('tycoons', () => {
  it('a warm tycoon donates political capital', () => {
    const s = world();
    love(s, 'ty-a');
    tickBusinessMonthly(s, rng(s.meta.rng));
    expect(s.stats.politicalCapital).toBeGreaterThan(20);
  });

  it("a hostile owner's outlet drags approval down and sours", () => {
    const s = world();
    hate(s, 'ty-a');
    tickBusinessMonthly(s, rng(s.meta.rng));
    expect(s.stats.approval).toBeLessThan(50);
    expect(s.outlets.paper!.relation).toBeLessThan(0);
  });

  it('elites follow wealth-weighted tycoon opinion', () => {
    const warm = world('e');
    const cold = world('e');
    love(warm, 'ty-a');
    hate(cold, 'ty-a');
    tickBusinessMonthly(warm, rng(warm.meta.rng));
    tickBusinessMonthly(cold, rng(cold.meta.rng));
    expect(warm.powerBases.elites).toBeGreaterThan(50);
    expect(cold.powerBases.elites).toBeLessThan(50);
  });

  it('frightened money flees an authoritarian regime', () => {
    const s = world('flight');
    s.regime.type = 'dictatorship';
    hate(s, 'ty-a');
    hate(s, 'ty-b');
    const r = rng(s.meta.rng);
    for (let m = 0; m < 6; m++) tickBusinessMonthly(s, r);
    expect(s.economy.pipeline.some((p) => p.label.startsWith('Capital flight'))).toBe(true);
  });
});

describe('business actions', () => {
  it('nationalising seizes the company and frightens every other tycoon', () => {
    const s = world();
    expect(performAction(s, { type: 'nationalise', params: { companyId: 'a' } }, rng(s.meta.rng))).toBeNull();
    expect(s.companies.a!.status).toBe('nationalised');
    expect(s.stats.treasury).toBeCloseTo(100 + 90);
    expect(s.characters['ty-a']!.memory.at(-1)!.kind).toBe('betrayed');
    expect(s.characters['ty-b']!.memory.at(-1)!.kind).toBe('threatened');
    expect(performAction(s, { type: 'nationalise', params: { companyId: 'a' } }, rng(s.meta.rng))).toMatch(/already/);
  });

  it('regulation is for governments only', () => {
    const s = world();
    s.meta.role = 'opposition';
    expect(performAction(s, { type: 'regulate', params: { companyId: 'b' } }, rng(s.meta.rng))).toMatch(/role/);
    s.meta.role = 'head';
    expect(performAction(s, { type: 'regulate', params: { companyId: 'b' } }, rng(s.meta.rng))).toBeNull();
    expect(s.companies.b!.value).toBeCloseTo(54);
  });

  it('only tycoons can be courted', () => {
    const s = makeState('c', [person('x')]);
    expect(performAction(s, { type: 'courtTycoon', params: { targetId: 'x' } }, rng(s.meta.rng))).toMatch(/money/);
  });
});
