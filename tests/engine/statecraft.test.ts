import { beforeAll, describe, expect, it } from 'vitest';
import { advance, createGame, identityOf, listActions, step } from '../../src/engine';
import { capitalIncome, startWeek } from '../../src/engine/agenda';
import { EMERGENCY } from '../../src/engine/emergency';
import { tickProgrammesMonthly } from '../../src/engine/programmes';
import { rng } from '../../src/engine/rng';
import { openWars, tickWars, warWith } from '../../src/engine/war';
import type { GameState } from '../../src/engine/types';
import { registerPacks } from '../../src/packs';

beforeAll(registerPacks);

const rep = (seed = 'sc') => createGame({ countryId: 'us', partyId: 'rep', mode: 'presentDay', seed });
const flush = (s: GameState): GameState => ({ ...s, stats: { ...s.stats, ap: 13, politicalCapital: 100 } });
const act = (s: GameState, type: string, params: Record<string, unknown> = {}) => step(flush(s), { type, params });

function days(s: GameState, n: number): GameState {
  let cur = s;
  let left = n;
  while (left > 0) {
    cur = { ...cur, pending: cur.pending.map((p) => ({ ...p, interrupt: false })) };
    const res = advance(cur, 'day');
    cur = res.state;
    left -= Math.max(1, res.daysAdvanced);
    if (cur.meta.ended) break;
  }
  return cur;
}

describe('time and capital', () => {
  it('earns capital weekly with a visible breakdown, never above the cap', () => {
    const s = rep();
    const inc = capitalIncome(s);
    expect(inc.parts.length).toBeGreaterThanOrEqual(3);
    expect(inc.total).toBeGreaterThanOrEqual(0);
    s.stats.politicalCapital = 99.5;
    startWeek(s);
    expect(s.stats.politicalCapital).toBeLessThanOrEqual(100);
  });

  it('refuses actions that would take capital below zero, saying exactly why', () => {
    const s = rep();
    s.stats.politicalCapital = 2;
    const res = step(s, { type: 'declareEmergency' });
    expect(res.error).toMatch(/Needs 10 capital; you have 2/);
  });
});

describe('states of emergency', () => {
  it('lapses on its own after ninety days', () => {
    let s = act(rep('em1'), 'declareEmergency').state;
    expect(s.regime.type).toBe('emergency');
    expect(s.regime.until).toBe(s.meta.day + EMERGENCY.termDays);
    s.regime.judicialIndependence = 0;
    s = days(s, EMERGENCY.termDays + 2);
    expect(s.regime.type).toBe('democracy');
    expect(s.history.some((e) => e.tags.includes('expired'))).toBe(true);
  });

  it('can be extended, up to a limit, and lifted', () => {
    let s = act(rep('em2'), 'declareEmergency').state;
    const until = s.regime.until!;
    s = act(s, 'extendEmergency').state;
    expect(s.regime.until).toBe(until + EMERGENCY.termDays);
    s.regime.extensions = EMERGENCY.maxExtensions;
    expect(act(s, 'extendEmergency').error).toMatch(/will not accept another/);
    s = act(s, 'liftEmergency').state;
    expect(s.regime.type).toBe('democracy');
    expect(act(s, 'liftEmergency').error).not.toBeNull();
  });

  it('skips elections while they are suspended, and the calendar can be restored', () => {
    let s = act(rep('em3'), 'declareEmergency').state;
    s.regime.electionsSuspended = true;
    s.regime.until = s.meta.day + 2000;
    s.regime.judicialIndependence = 0;
    s.campaign.nextElection = { date: '2026-12-03', kind: 'midterm' };
    s = days(s, 3);
    expect(s.campaign.results.length).toBe(0);
    expect(s.history.some((e) => e.tags.includes('suspended'))).toBe(true);
    s = act(s, 'restoreElections').state;
    expect(s.regime.electionsSuspended).toBe(false);
  });

  it('a dictatorship can restore the constitution', () => {
    const s = rep('dict');
    s.regime.type = 'dictatorship';
    s.regime.electionsSuspended = true;
    const out = act(s, 'restoreConstitution').state;
    expect(out.regime.type).toBe('democracy');
    expect(out.regime.electionsSuspended).toBe(false);
  });
});

describe('spending programmes', () => {
  it('pays small programmes from the Treasury and refuses large ones without Congress', () => {
    const s = rep('pg1');
    expect(act(s, 'fundProgramme', { programmeId: 'shipbuilding', route: 'treasury' }).error).toMatch(/Congress must appropriate/);
    const res = act(s, 'fundProgramme', { programmeId: 'munitions', route: 'treasury' });
    expect(res.error).toBeNull();
    expect(Object.values(res.state.programmes)[0]!.status).toBe('building');
  });

  it('emergency reprogramming needs an emergency or a war', () => {
    const s = rep('pg2');
    expect(act(s, 'fundProgramme', { programmeId: 'border-barrier', route: 'emergency' }).error).toMatch(/Only under a state of emergency/);
    const em = act(s, 'declareEmergency').state;
    const res = act(em, 'fundProgramme', { programmeId: 'border-barrier', route: 'emergency' });
    expect(res.error).toBeNull();
    expect(Object.values(res.state.facts).some((f) => f.kind === 'reprogramming')).toBe(true);
  });

  it('spends month by month and builds something at the end', () => {
    let s = act(rep('pg3'), 'fundProgramme', { programmeId: 'munitions', route: 'treasury' }).state;
    const before = { treasury: s.stats.treasury, munitions: s.defense.munitions };
    const r = rng(s.meta.rng);
    for (let i = 0; i < 20; i++) tickProgrammesMonthly(s, r);
    const p = Object.values(s.programmes)[0]!;
    expect(p.status).toBe('complete');
    expect(s.stats.treasury).toBeLessThan(before.treasury - 25);
    expect(s.defense.munitions).toBeGreaterThan(before.munitions + 20);
  });

  it('an appropriation goes to a vote and either passes or costs capital', () => {
    const s = rep('pg4');
    const res = act(s, 'fundProgramme', { programmeId: 'highways', route: 'congress' });
    expect(res.error).toBeNull();
    expect(res.state.history.some((e) => e.tags.includes('appropriated') || e.tags.includes('failed'))).toBe(true);
  });

  it('can be cancelled', () => {
    let s = act(rep('pg5'), 'fundProgramme', { programmeId: 'munitions', route: 'treasury' }).state;
    const id = Object.keys(s.programmes)[0]!;
    s = act(s, 'cancelProgramme', { programmeStateId: id }).state;
    expect(s.programmes[id]!.status).toBe('cancelled');
  });
});

describe('war', () => {
  it('a strike starts a war with every lever still available', () => {
    const s = act(rep('w1'), 'militaryStrike', { nationId: 'ir' }).state;
    expect(warWith(s, 'ir')).toBeTruthy();
    const open = listActions(flush(s)).filter((a) => a.group === 'war' && a.available).map((a) => a.id);
    for (const id of ['escalateWar', 'seekWarAuthorization', 'toggleBlockade', 'rallyCoalition', 'backchannel', 'seekCeasefire', 'withdrawForces', 'warBonds']) expect(open).toContain(id);
    // Ordinary government goes on.
    expect(act(s, 'introduceBill', { billId: 'infrastructure' }).error).toBeNull();
    expect(act(s, 'fundProgramme', { programmeId: 'war-production', route: 'emergency' }).error).toBeNull();
  });

  it('runs week by week: casualties, cost, munitions burned', () => {
    let s = act(rep('w2'), 'militaryStrike', { nationId: 'ir' }).state;
    s = act(s, 'escalateWar', { nationId: 'ir' }).state;
    const w0 = { ...warWith(s, 'ir')! };
    const muni = s.defense.munitions;
    const r = rng(s.meta.rng);
    for (let i = 0; i < 8; i++) {
      s.meta.day += 7;
      tickWars(s, r, true, i % 4 === 0);
    }
    const w = Object.values(s.wars)[0]!;
    expect(w.casualties).toBeGreaterThan(w0.casualties);
    expect(w.spent).toBeGreaterThan(0);
    expect(s.defense.munitions).toBeLessThan(muni);
  });

  it('can end by withdrawal, and the country is no longer at war', () => {
    let s = act(rep('w3'), 'militaryStrike', { nationId: 'ir' }).state;
    s = act(s, 'withdrawForces', { nationId: 'ir' }).state;
    expect(openWars(s)).toHaveLength(0);
    expect(s.nations.ir!.atWar).toBe(false);
    expect(Object.values(s.wars)[0]!.outcome).toBe('withdrawal');
  });

  it('a back channel makes a ceasefire likelier', () => {
    let s = act(rep('w4'), 'militaryStrike', { nationId: 'ru' }).state;
    const before = warWith(s, 'ru')!.talks;
    s = act(s, 'backchannel', { nationId: 'ru' }).state;
    expect(warWith(s, 'ru')!.talks).toBeGreaterThan(before);
  });
});

describe('identity', () => {
  it('foreign leaders show who they are, what they want and what they can do to you', () => {
    const s = rep();
    const id = identityOf(s, s.characters['ru-leader']!);
    expect(id.archetype).toMatch(/nuclear/i);
    expect(id.agenda.length).toBeGreaterThan(10);
    expect(id.backing).toMatch(/Russia/);
    expect(id.leverage.join(' ')).toMatch(/nuclear/i);
  });

  it('cabinet members explain how they feel about you', () => {
    let s = rep();
    s = act(s, 'rebuke', { targetId: 'rep-treasury', publicly: true }).state;
    const id = identityOf(s, s.characters['rep-treasury']!);
    expect(id.reasons[0]).toMatch(/humiliated/);
  });
});
