import { describe, expect, it } from 'vitest';
import { addPolicy, policyStrength, tickEconomyMonthly } from '../../src/engine/economy';
import { rng } from '../../src/engine/rng';
import { makeState } from '../helpers';

const stimulus = { label: 'Stimulus', growth: 1, inflation: 0.5, deficit: 300, lagDays: 90, durationDays: 365 };

describe('economy', () => {
  it('ramps a policy in over its lag, holds it, then fades it out', () => {
    const p = { ...stimulus, startDay: 0 };
    expect(policyStrength(p, 0)).toBe(0);
    expect(policyStrength(p, 7)).toBeCloseTo(7 / 90);
    expect(policyStrength(p, 90)).toBe(1);
    expect(policyStrength(p, 400)).toBe(1);
    expect(policyStrength(p, 455 + 45)).toBeCloseTo(0.5);
    expect(policyStrength(p, 600)).toBe(0);
  });

  it('converges to trend growth with no policies', () => {
    const s = makeState('econ');
    s.economy.gdpGrowth = -3;
    const r = rng(s.meta.rng);
    for (let m = 0; m < 24; m++) {
      s.meta.day += 30;
      tickEconomyMonthly(s, r);
    }
    expect(Math.abs(s.economy.gdpGrowth - s.economy.trendGrowth)).toBeLessThan(0.5);
  });

  it('removes expired policies from the pipeline', () => {
    const s = makeState();
    addPolicy(s, { ...stimulus, durationDays: 30, lagDays: 10 });
    const r = rng(s.meta.rng);
    s.meta.day = 100;
    tickEconomyMonthly(s, r);
    expect(s.economy.pipeline).toHaveLength(0);
  });

  it('borrows the ordinary deficit onto the debt and charges only extra spending to the treasury', () => {
    const s = makeState();
    const r = rng(s.meta.rng);
    const debt = s.economy.debtToGdp;
    for (let m = 0; m < 12; m++) {
      s.meta.day += 30;
      tickEconomyMonthly(s, r);
    }
    expect(s.stats.treasury).toBeCloseTo(100, 6);
    expect(s.economy.debtToGdp).toBeGreaterThan(debt);
    addPolicy(s, { label: 'Stimulus', growth: 0, inflation: 0, deficit: 120, lagDays: 1, durationDays: 400 });
    for (let m = 0; m < 6; m++) {
      s.meta.day += 30;
      tickEconomyMonthly(s, r);
    }
    expect(s.stats.treasury).toBeLessThan(100);
  });

  it('a stimulus lifts growth only after its lag', () => {
    const base = makeState('lag');
    const boosted = makeState('lag');
    addPolicy(boosted, stimulus);
    const rb = rng(base.meta.rng);
    const rs = rng(boosted.meta.rng);
    for (let m = 0; m < 8; m++) {
      base.meta.day += 30;
      boosted.meta.day += 30;
      tickEconomyMonthly(base, rb);
      tickEconomyMonthly(boosted, rs);
    }
    expect(boosted.economy.gdpGrowth - base.economy.gdpGrowth).toBeGreaterThan(0.6);
  });
});
