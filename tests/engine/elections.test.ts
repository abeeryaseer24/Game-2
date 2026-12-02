import { beforeAll, describe, expect, it } from 'vitest';
import { advance, createGame, step } from '../../src/engine';
import { forecast, nationalShare, tickFundraisingMonthly } from '../../src/engine/elections';
import { remember } from '../../src/engine/memory';
import { rng } from '../../src/engine/rng';
import type { GameState } from '../../src/engine/types';
import { registerPacks } from '../../src/packs';
import { US_UNITS } from '../../src/packs/us/states';

beforeAll(registerPacks);

const rep = (seed = 'el') => createGame({ countryId: 'us', partyId: 'rep', mode: 'presentDay', seed });
const dem = (seed = 'el') => createGame({ countryId: 'us', partyId: 'dem', mode: 'presentDay', seed });

/** Moves the clock to a date without simulating the days between. */
function at(s: GameState, date: string): GameState {
  return { ...s, meta: { ...s.meta, startDate: date, date, day: 0 } };
}

/** Plays forward, letting decisions lapse, until a date passes or the run ends. */
function playTo(s: GameState, date: string): GameState {
  let cur = s;
  while (cur.meta.date < date && !cur.meta.ended) {
    cur = { ...cur, pending: cur.pending.map((p) => ({ ...p, interrupt: false })) };
    while (cur.campaign.debate) cur = step(cur, { type: 'answerDebate', params: { approach: 'record' } }).state;
    cur = advance(cur, 'day').state;
  }
  return cur;
}

describe('the map', () => {
  it('has 538 electoral votes and counts each voter once', () => {
    expect(US_UNITS.reduce((a, u) => a + u.ev, 0)).toBe(538);
    expect(US_UNITS.filter((u) => u.id !== u.state).every((u) => u.votes === 0)).toBe(true);
    expect(new Set(US_UNITS.map((u) => u.id)).size).toBe(US_UNITS.length);
  });

  it('forecasts all 538 votes, and a popular leader carries more states', () => {
    const s = rep();
    const f = forecast(s);
    expect((f.ev.rep ?? 0) + (f.ev.dem ?? 0)).toBe(538);
    const loved = forecast({ ...s, stats: { ...s.stats, approval: 70 } });
    expect(loved.ev.rep!).toBeGreaterThan(f.ev.rep!);
    expect(nationalShare({ ...s, stats: { ...s.stats, approval: 70 } }).rep).toBeGreaterThan(55);
  });
});

describe('money', () => {
  it('raises money every month, three times as fast in a presidential year', () => {
    const s = rep();
    const r = rng(s.meta.rng);
    const before = s.campaign.funds.rep!;
    tickFundraisingMonthly(s, r);
    const normal = s.campaign.funds.rep! - before;
    expect(normal).toBeGreaterThan(5);
    const y = at(rep(), '2028-03-01');
    const b2 = y.campaign.funds.rep!;
    tickFundraisingMonthly(y, rng(y.meta.rng));
    expect(y.campaign.funds.rep! - b2).toBeGreaterThan(normal * 2);
  });

  it('a super PAC follows its tycoon’s opinion of the nominee', () => {
    const s = rep('pac');
    for (let i = 0; i < 3; i++) remember(s.characters['ty-linden']!, s.meta.playerId, 'promoted', 0);
    tickFundraisingMonthly(s, rng(s.meta.rng));
    expect(s.campaign.groups['pac-linden']!.backing).toBe('rep');
  });

  it('state networks spend on the ground in their own state', () => {
    const s = at(rep('net'), '2028-05-01');
    tickFundraisingMonthly(s, rng(s.meta.rng));
    const tx = s.campaign.effort.TX;
    expect((tx?.ads.rep ?? 0) + (tx?.ads.dem ?? 0)).toBeGreaterThan(0);
  });

  it('campaign actions spend the war chest and refuse overspending', () => {
    let s = rep('spend');
    const chest = s.campaign.funds.rep!;
    const res = step(s, { type: 'runAds', params: { unitId: 'PA', amount: 10 } });
    expect(res.error).toBeNull();
    s = res.state;
    expect(s.campaign.funds.rep).toBeCloseTo(chest - 10);
    expect(s.campaign.effort.PA!.ads.rep).toBe(10);
    expect(step(s, { type: 'runAds', params: { unitId: 'PA', amount: 9999 } }).error).toMatch(/war chest/);
    expect(step(s, { type: 'runAds', params: { unitId: 'ZZ', amount: 1 } }).error).toMatch(/No such state/);
  });
});

describe('election night', () => {
  it('a popular president is re-elected, and Congress and the calendar move on', () => {
    let s = at(rep('win'), '2028-11-06');
    s = { ...s, stats: { ...s.stats, approval: 68 } };
    const res = advance(s, 'week');
    expect(res.stoppedBy).toBe('election');
    const result = res.state.campaign.results.at(-1)!;
    expect(result.kind).toBe('presidential');
    expect(result.winner).toBe('rep');
    expect(result.ev.rep! + result.ev.dem!).toBe(538);
    expect(result.popular.rep!).toBeGreaterThan(result.popular.dem!);
    expect(res.state.campaign.nextElection.date).toBe('2030-11-05');
    expect(res.state.meta.ended).toBeNull();
    const house = res.state.legislature.chambers.find((c) => c.id === 'house')!;
    expect(house.byParty.rep! + house.byParty.dem!).toBe(435);
  });

  it('an unpopular president loses and the run ends', () => {
    let s = at(rep('lose'), '2028-11-06');
    s = { ...s, stats: { ...s.stats, approval: 22 } };
    const res = advance(s, 'week');
    expect(res.state.campaign.results.at(-1)!.winner).toBe('dem');
    expect(res.state.meta.ended?.reason).toBe('lostReelection');
  });

  it('an opposition leader who wins is sworn in on 20 January', () => {
    let s = at(dem('oath'), '2028-11-06');
    s = { ...s, stats: { ...s.stats, approval: 72 } };
    s = advance(s, 'week').state;
    expect(s.campaign.results.at(-1)!.winner).toBe('dem');
    expect(s.meta.role).toBe('opposition');
    s = playTo(at(s, '2029-01-18'), '2029-01-21');
    expect(s.meta.role).toBe('head');
    expect(s.meta.termStart).toBe('2029-01-20');
    expect(s.characters[s.meta.playerId]!.post).toBe('President of the United States');
    expect(s.parties.dem!.inGovernment).toBe(true);
    expect(s.characters['rep-leader']!.post).toBe('Former President');
  });

  it('a midterm changes Congress without changing the president', () => {
    let s = at(rep('mid'), '2030-11-04');
    s = { ...s, campaign: { ...s.campaign, nextElection: { date: '2030-11-05', kind: 'midterm' } }, stats: { ...s.stats, approval: 25 } };
    const res = advance(s, 'week');
    const result = res.state.campaign.results.at(-1)!;
    expect(result.kind).toBe('midterm');
    expect(result.winner).toBeNull();
    expect(result.houseAfter.dem!).toBeGreaterThan(result.houseAfter.rep!);
    expect(res.state.meta.role).toBe('head');
  });
});

describe('primaries', () => {
  it('opens a primary for the opposition leader and can end the run', () => {
    let s = at(dem('prim'), '2028-01-01');
    // The whole party has turned on you.
    for (const c of Object.values(s.characters)) if (c.partyId === 'dem' && c.id !== s.meta.playerId) for (let i = 0; i < 3; i++) remember(c, s.meta.playerId, 'betrayed', 0);
    s = { ...s, stats: { ...s.stats, approval: 15 } };
    s = advance(s, 'day').state;
    expect(s.campaign.primary?.candidates.length).toBe(3);
    s = playTo(s, '2028-06-30');
    expect(s.meta.ended?.reason).toBe('lostPrimary');
    expect(s.campaign.nominees.dem).not.toBe(s.meta.playerId);
  });

  it('a well-liked leader wins the nomination', () => {
    let s = at(dem('prim2'), '2028-01-01');
    for (const c of Object.values(s.characters)) if (c.partyId === 'dem' && c.id !== s.meta.playerId) for (let i = 0; i < 2; i++) remember(c, s.meta.playerId, 'promoted', 0);
    s = { ...s, stats: { ...s.stats, approval: 55 } };
    s = playTo(s, '2028-06-30');
    expect(s.campaign.nominees.dem).toBe(s.meta.playerId);
    expect(s.meta.ended).toBeNull();
  });
});
