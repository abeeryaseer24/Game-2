import { beforeAll, describe, expect, it } from 'vitest';
import { advance, createGame, step } from '../../src/engine';
import { openCrises, rollHazards, tickCrises } from '../../src/engine/crises';
import { canBlock, SHUTDOWN } from '../../src/engine/fiscal';
import { remember } from '../../src/engine/memory';
import { rng } from '../../src/engine/rng';
import { findStorylet, fireStorylet } from '../../src/engine/storylets';
import type { GameState } from '../../src/engine/types';
import { registerPacks } from '../../src/packs';
import { US_PACK } from '../../src/packs/us/pack';

beforeAll(registerPacks);

const rep = (seed = 'cr') => createGame({ countryId: 'us', partyId: 'rep', mode: 'presentDay', seed });
const dem = (seed = 'cr') => createGame({ countryId: 'us', partyId: 'dem', mode: 'presentDay', seed });

function fire(s: GameState, id: string): GameState {
  const st = findStorylet(US_PACK.storylets, id)!;
  fireStorylet(s, st, { minister: 'rep-homeland' }, rng(s.meta.rng));
  return s;
}

function days(s: GameState, n: number) {
  const r = rng(s.meta.rng);
  for (let i = 0; i < n; i++) {
    s.meta.day += 1;
    tickCrises(s, r);
  }
}

describe('disasters', () => {
  it('a hurricane opens a crisis run by the responsible minister and costs approval daily', () => {
    const s = fire(rep(), 'hurricane');
    const [c] = openCrises(s);
    expect(c?.kind).toBe('hurricane');
    expect(c?.ministerId).toBe('rep-homeland');
    expect(s.pending[0]!.cast.crisis).toBe(c!.id);
    const before = s.stats.approval;
    days(s, 5);
    expect(s.stats.approval).toBeLessThan(before);
  });

  it('a strong response ends in praise; a weak one leaves a fact behind', () => {
    const good = fire(rep('g'), 'tornadoes');
    const cg = openCrises(good)[0]!;
    cg.response = 0.95;
    days(good, 30);
    expect(good.crises[cg.id]!.outcome).toBe('handled');

    const bad = fire(rep('b'), 'tornadoes');
    const cb = openCrises(bad)[0]!;
    cb.response = 0;
    bad.characters['rep-homeland']!.traits.competence = 0;
    days(bad, 30);
    expect(bad.crises[cb.id]!.outcome).toBe('botched');
    expect(Object.values(bad.facts).some((f) => f.kind === 'botchedResponse')).toBe(true);
  });

  it('taking charge improves the response', () => {
    let s = fire(rep('lead'), 'floods');
    const c = openCrises(s)[0]!;
    const before = c.response;
    const res = step(s, { type: 'choose', params: { pendingId: s.pending[0]!.id, choice: 0 } });
    expect(res.error).toBeNull();
    s = res.state;
    expect(s.crises[c.id]!.response).toBeGreaterThan(before);
  });

  it('an opposition leader is not charged for the government’s disaster', () => {
    const s = dem('opp');
    const st = findStorylet(US_PACK.storylets, 'hurricane')!;
    fireStorylet(s, st, { minister: 'rep-homeland' }, rng(s.meta.rng));
    const before = s.stats.approval;
    days(s, 5);
    expect(s.stats.approval).toBe(before);
  });

  it('hazards respect their months', () => {
    const s = rep('season');
    s.meta.date = '2027-01-15';
    const r = rng(s.meta.rng);
    for (let i = 0; i < 3000; i++) rollHazards(s, r);
    expect(s.lastFired.hurricane).toBeUndefined();
    expect(s.lastFired['winter-grid']).toBeDefined();
  });
});

describe('shutdowns', () => {
  it('the opposition can block with 47 senators', () => {
    expect(canBlock(rep(), 'dem')).toBe(true);
  });

  it('refusing to negotiate with a hostile opposition shuts the government', () => {
    let s = rep('shut');
    for (let i = 0; i < 3; i++) remember(s.characters['dem-leader']!, s.meta.playerId, 'humiliated', 0);
    s = { ...s, meta: { ...s.meta, startDate: '2027-01-08', date: '2027-01-08', day: 0 } };
    let res = advance(s, 'day');
    expect(res.stoppedBy).toBe('decision');
    const p = res.state.pending.find((x) => x.storyletId === 'funding-showdown')!;
    s = step(res.state, { type: 'choose', params: { pendingId: p.id, choice: 2 } }).state;
    for (let i = 0; i < 30 && typeof s.flags[SHUTDOWN] !== 'string'; i++) {
      s = { ...s, pending: s.pending.map((x) => ({ ...x, interrupt: false })) };
      res = advance(s, 'day');
      s = res.state;
    }
    expect(typeof s.flags[SHUTDOWN]).toBe('string');
    expect(openCrises(s).some((c) => c.kind === 'shutdown')).toBe(true);
  });

  it('a deal keeps the government open', () => {
    let s = rep('deal');
    s = { ...s, meta: { ...s.meta, startDate: '2027-01-08', date: '2027-01-08', day: 0 } };
    s = advance(s, 'day').state;
    const p = s.pending.find((x) => x.storyletId === 'funding-showdown')!;
    s = step(s, { type: 'choose', params: { pendingId: p.id, choice: 0 } }).state;
    for (let i = 0; i < 30; i++) {
      s = { ...s, pending: s.pending.map((x) => ({ ...x, interrupt: false })) };
      s = advance(s, 'day').state;
    }
    expect(s.flags[SHUTDOWN]).toBeUndefined();
    expect(s.flags['fiscal:fundedUntil']).toBe('2027-10-01');
  });

  it('giving in ends the shutdown and costs capital', () => {
    let s = rep('give');
    for (let i = 0; i < 3; i++) remember(s.characters['dem-leader']!, s.meta.playerId, 'humiliated', 0);
    s = { ...s, meta: { ...s.meta, startDate: '2027-01-29', date: '2027-01-29', day: 0 }, flags: { ...s.flags, 'fiscal:stance': 'refuse' } };
    s = advance(s, 'day').state;
    expect(typeof s.flags[SHUTDOWN]).toBe('string');
    for (let i = 0; i < 10 && !s.pending.some((p) => p.storyletId === 'shutdown-week-gov'); i++) {
      s = advance({ ...s, pending: s.pending.map((x) => ({ ...x, interrupt: false })) }, 'day').state;
    }
    const p = s.pending.find((x) => x.storyletId === 'shutdown-week-gov')!;
    const pc = s.stats.politicalCapital;
    s = step(s, { type: 'choose', params: { pendingId: p.id, choice: 1 } }).state;
    expect(s.flags[SHUTDOWN]).toBeUndefined();
    expect(s.stats.politicalCapital).toBeLessThan(pc);
  });

  it('an opposition leader with the votes can force a shutdown', () => {
    let s = dem('force');
    s = { ...s, meta: { ...s.meta, startDate: '2027-01-29', date: '2027-01-29', day: 0 }, flags: { ...s.flags, 'fiscal:stance': 'block' } };
    s = advance(s, 'day').state;
    expect(typeof s.flags[SHUTDOWN]).toBe('string');
  });
});
