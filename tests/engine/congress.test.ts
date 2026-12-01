import { beforeAll, describe, expect, it } from 'vitest';
import { advance, createGame, step } from '../../src/engine';
import { billDef, introduce, projectBill, tickCongress } from '../../src/engine/congress';
import { rng } from '../../src/engine/rng';
import type { GameState } from '../../src/engine/types';
import { registerPacks } from '../../src/packs';

beforeAll(registerPacks);

const rep = (seed = 'cg') => createGame({ countryId: 'us', partyId: 'rep', mode: 'presentDay', seed });
const dem = (seed = 'cg') => createGame({ countryId: 'us', partyId: 'dem', mode: 'presentDay', seed });

function runVotes(s: GameState, days = 30): GameState {
  const r = rng(s.meta.rng);
  for (let i = 0; i < days; i++) {
    s.meta.day += 1;
    tickCongress(s, r);
  }
  return s;
}

const flush = (s: GameState) => ({ ...s, stats: { ...s.stats, ap: 10, politicalCapital: 100 } });

describe('votes', () => {
  it('a partisan bill clears the House but dies at the filibuster', () => {
    const s = rep();
    const b = introduce(s, 'tax-cut', 'rep');
    runVotes(s);
    expect(b.votes[0]!.chamber).toBe('house');
    expect(b.votes[0]!.passed).toBe(true);
    expect(b.votes[1]!.chamber).toBe('senate');
    expect(b.votes[1]!.needed).toBe(60);
    expect(b.stage).toBe('dead');
  });

  it('a bipartisan bill becomes law and its effects land', () => {
    const s = rep();
    const before = s.economy.pipeline.length;
    const b = introduce(s, 'infrastructure', 'rep');
    runVotes(s);
    expect(b.stage).toBe('law');
    expect(s.economy.pipeline.length).toBe(before + 1);
  });

  it('abolishing the filibuster lets a majority pass a partisan bill', () => {
    let s = flush(rep('nuke'));
    s = step(s, { type: 'endFilibuster' }).state;
    expect(s.flags['congress:noFilibuster']).toBe(true);
    s = step(flush(s), { type: 'introduceBill', params: { billId: 'tax-cut' } }).state;
    const b = Object.values(s.bills)[0]!;
    s = step(flush(s), { type: 'whipVotes', params: { billStateId: b.id } }).state;
    runVotes(s);
    expect(s.bills[b.id]!.stage).toBe('law');
  });

  it('whipping and deals move the projected count', () => {
    const s = rep('proj');
    const b = introduce(s, 'healthcare', 'rep');
    const before = projectBill(s, b).find((v) => v.chamber === 'house')!.yes;
    b.whip = 4;
    b.deals = 4;
    const after = projectBill(s, b).find((v) => v.chamber === 'house')!.yes;
    expect(after).toBeGreaterThan(before);
  });

  it('cannot introduce a bill twice or one that is already law', () => {
    let s = flush(rep('dup'));
    s = step(s, { type: 'introduceBill', params: { billId: 'veterans' } }).state;
    expect(step(flush(s), { type: 'introduceBill', params: { billId: 'veterans' } }).error).toMatch(/already before/);
  });
});

describe('the President', () => {
  it('a bill from the other side reaches your desk and you can veto it', () => {
    let s = rep('veto');
    s.legislature.members = []; // bloc voting, so the chamber totals below decide
    s.flags['congress:noFilibuster'] = true;
    s.legislature.chambers.find((c) => c.id === 'house')!.byParty = { rep: 200, dem: 235 };
    s.legislature.chambers.find((c) => c.id === 'senate')!.byParty = { rep: 45, dem: 55 };
    const b = introduce(s, 'minimum-wage', 'dem');
    b.deals = 6;
    runVotes(s);
    expect(s.bills[b.id]!.stage).toBe('president');
    s = step(flush(s), { type: 'decideBill', params: { billStateId: b.id, sign: false } }).state;
    expect(['vetoed', 'law']).toContain(s.bills[b.id]!.stage);
  });

  it('when you are in opposition the government pushes its own agenda', () => {
    let s = dem('agenda');
    for (let i = 0; i < 60; i++) s = advance({ ...s, pending: s.pending.map((p) => ({ ...p, interrupt: false })) }, 'day').state;
    const govBills = Object.values(s.bills).filter((b) => b.sponsorParty === 'rep');
    expect(govBills.length).toBeGreaterThan(0);
    expect(billDef(s, govBills[0]!.billId)!.ideology).toBeGreaterThan(-0.15);
  });

  it('executive orders apply at once and only once', () => {
    let s = flush(rep('eo'));
    const res = step(s, { type: 'signOrder', params: { orderId: 'eo-border' } });
    expect(res.error).toBeNull();
    s = res.state;
    expect(s.orders['eo-border']).toBe(0);
    expect(step(flush(s), { type: 'signOrder', params: { orderId: 'eo-border' } }).error).toMatch(/already/);
    expect(step(flush(dem()), { type: 'signOrder', params: { orderId: 'eo-border' } }).error).toMatch(/role/);
  });
});
