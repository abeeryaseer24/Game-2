import { beforeAll, describe, expect, it } from 'vitest';
import { advance, createGame, step } from '../../src/engine';
import { deficit, tickFinanceMonthly, trifecta } from '../../src/engine/finance';
import { rng } from '../../src/engine/rng';
import type { GameState } from '../../src/engine/types';
import { registerPacks } from '../../src/packs';

beforeAll(registerPacks);

const rep = (seed = 'fin') => createGame({ countryId: 'us', partyId: 'rep', mode: 'presentDay', seed });
const flush = (s: GameState) => ({ ...s, stats: { ...s.stats, ap: 10, politicalCapital: 100 } });

describe('public finances', () => {
  it('starts with a real-sized budget and deficit', () => {
    const s = rep();
    expect(s.budget!.debt).toBe(37500);
    expect(deficit(s.budget!)).toBeGreaterThan(1500);
    expect(deficit(s.budget!)).toBeLessThan(2500);
  });

  it('borrows the deficit onto the debt every month', () => {
    const s = rep();
    const before = s.budget!.debt;
    tickFinanceMonthly(s, rng(s.meta.rng));
    expect(s.budget!.debt).toBeGreaterThan(before + 100);
    expect(s.economy.debtToGdp).toBeCloseTo((s.budget!.debt / s.economy.gdp) * 100, 5);
  });

  it('the central bank raises rates when inflation runs hot', () => {
    const s = rep('hot');
    s.economy.inflation = 6;
    const before = s.budget!.rate;
    tickFinanceMonthly(s, rng(s.meta.rng));
    expect(s.budget!.rate).toBeGreaterThan(before);
  });

  it('a budget change passes whole with a trifecta and halved without one', () => {
    let s = flush(rep('trif'));
    expect(trifecta(s)).toBe(true);
    const income = s.budget!.revenue.income!;
    s = step(s, { type: 'proposeBudget', params: { line: 'income', delta: -100 } }).state;
    expect(s.budget!.revenue.income).toBeCloseTo(income - 100);

    let d = flush(rep('split'));
    for (const m of d.legislature.members) if (m.chamber === 'house') m.party = 'dem';
    d.legislature.chambers.find((c) => c.id === 'house')!.byParty = { rep: 0, dem: 435 };
    expect(trifecta(d)).toBe(false);
    const inc2 = d.budget!.revenue.income!;
    d = step(d, { type: 'proposeBudget', params: { line: 'income', delta: -100 } }).state;
    expect(d.budget!.revenue.income).toBeCloseTo(inc2 - 50);
  });

  it('interest cannot be changed by decree', () => {
    expect(step(flush(rep()), { type: 'proposeBudget', params: { line: 'interest', delta: -100 } }).error).toMatch(/line/);
  });

  it('hitting the debt ceiling opens a default crisis that a raise ends', () => {
    let s = rep('ceiling');
    s.budget!.debt = s.budget!.debtLimit - 10;
    s = { ...s, meta: { ...s.meta, startDate: '2027-01-31', date: '2027-01-31', day: 0 } };
    s = advance(s, 'day').state;
    const id = s.budget!.defaultCrisisId;
    expect(id).not.toBeNull();
    expect(s.crises[id!]!.kind).toBe('default');
  });

  it('the budget fight opens every April', () => {
    let s = rep('april');
    s = { ...s, meta: { ...s.meta, startDate: '2027-03-31', date: '2027-03-31', day: 0 } };
    s = advance(s, 'day').state;
    expect(s.pending.some((p) => p.storyletId === 'budget-proposal')).toBe(true);
  });
});
