import { beforeAll, describe, expect, it } from 'vitest';
import { advance, createGame, step } from '../../src/engine';
import { rng } from '../../src/engine/rng';
import { tickRegimeMonthly, uprisingChance } from '../../src/engine/regime';
import type { GameState } from '../../src/engine/types';
import { registerPacks } from '../../src/packs';

beforeAll(registerPacks);

const president = (seed = 'reg') => createGame({ countryId: 'us', partyId: 'rep', mode: 'presentDay', seed });
const leader = (seed = 'reg') => createGame({ countryId: 'us', partyId: 'dem', mode: 'presentDay', seed });

/** Runs actions in order with full AP/PC each time; returns the final state or throws with the refusal. */
function doAll(s: GameState, actions: [string, Record<string, unknown>?][]): GameState {
  let cur = s;
  for (const [type, params] of actions) {
    cur = { ...cur, stats: { ...cur.stats, ap: 10, politicalCapital: 100 } };
    const res = step(cur, { type, params });
    if (res.error) throw new Error(`${type}: ${res.error}`);
    cur = res.state;
  }
  return cur;
}

describe('the road to dictatorship', () => {
  it('refuses each step before its preconditions', () => {
    const s = { ...president(), stats: { ...president().stats, ap: 10, politicalCapital: 100 } };
    expect(step(s, { type: 'proclaimRule' }).error).toMatch(/emergency/);
    expect(step(s, { type: 'suspendElections' }).error).toMatch(/emergency/);
    expect(step(s, { type: 'shutOutlet', params: { outletId: 'ledger' } }).error).toMatch(/ordinary rule/);
    const weak = { ...s, powerBases: { ...s.powerBases, army: 30 } };
    expect(step(weak, { type: 'declareEmergency' }).error).toMatch(/generals/);
    expect(step(leader(), { type: 'declareEmergency' }).error).toMatch(/role/);
  });

  it('reaches dictatorship through emergency, purge and suspension', () => {
    let s = president();
    s = { ...s, powerBases: { ...s.powerBases, army: 80 } };
    s = doAll(s, [['declareEmergency'], ['shutOutlet', { outletId: 'review' }], ['purgeCourts']]);
    s = { ...s, meta: { ...s.meta, day: s.meta.day + 30 } };
    s = doAll(s, [['purgeCourts'], ['suspendElections']]);
    s = { ...s, powerBases: { ...s.powerBases, army: 80 } };
    s = doAll(s, [['proclaimRule']]);
    expect(s.regime.type).toBe('dictatorship');
    expect(s.regime.electionsSuspended).toBe(true);
    expect(s.outlets.review!.banned).toBe(true);
    expect(s.regime.judicialIndependence).toBeLessThan(40);
    expect(s.powerBases.foreign).toBeLessThan(30);
  });

  it('a dictator cannot be removed by the party or the term limit', () => {
    let s = president();
    s = { ...s, regime: { ...s.regime, type: 'dictatorship' }, stats: { ...s.stats, leadershipSecurity: 0 } };
    s.meta = { ...s.meta, startDate: '2033-01-19', date: '2033-01-19' };
    const res = advance(s, 'day');
    expect(res.state.meta.ended).toBeNull();
  });

  it('a dictator who loses the army is eventually deposed', () => {
    const s = president('coup');
    s.regime.type = 'dictatorship';
    const r = rng(s.meta.rng);
    let reason: string | null = null;
    for (let m = 0; m < 400 && !reason; m++) {
      s.powerBases.army = 5;
      s.stats.stability = 20;
      reason = tickRegimeMonthly(s, r);
    }
    expect(['deposed', 'overthrown']).toContain(reason);
  });

  it('a stable democracy with a loyal army does not fall', () => {
    const s = president('calm');
    const r = rng(s.meta.rng);
    for (let m = 0; m < 240; m++) {
      s.stats.stability = 70;
      s.powerBases.army = 80;
      expect(tickRegimeMonthly(s, r)).toBeNull();
    }
  });
});

describe('the road to revolution', () => {
  it('refuses an uprising before the street is ready', () => {
    const s = { ...leader(), stats: { ...leader().stats, ap: 10 } };
    expect(step(s, { type: 'launchUprising' }).error).toMatch(/not ready/);
    expect(step(s, { type: 'generalStrike' }).error).toMatch(/walk out/);
  });

  it('organising and sounding out officers builds the bases and leaves evidence', () => {
    const s = doAll(leader(), [['organiseRally'], ['buildNetwork'], ['courtOfficers']]);
    expect(s.powerBases.street).toBeGreaterThan(25);
    expect(s.powerBases.army).toBeGreaterThan(70);
    expect(Object.values(s.facts).some((f) => f.kind === 'sedition' && f.implicates.includes(s.meta.playerId))).toBe(true);
  });

  it('a strong uprising can put the player in power', () => {
    for (let i = 0; i < 20; i++) {
      let s = leader(`rev-${i}`);
      s = { ...s, powerBases: { army: 95, police: 5, elites: 80, street: 95, foreign: 50 }, stats: { ...s.stats, stability: 10 } };
      expect(uprisingChance(s)).toBeGreaterThan(0.85);
      s = doAll(s, [['launchUprising']]);
      if (s.meta.role === 'head') {
        expect(s.regime.type).toBe('revolutionary');
        expect(s.parties.dem!.inGovernment).toBe(true);
        expect(s.parties.rep!.inGovernment).toBe(false);
        expect(s.characters['rep-leader']!.status).toBe('detained');
        expect(s.characters[s.meta.playerId]!.post).toBe('President of the United States');
        return;
      }
    }
    throw new Error('no uprising succeeded in 20 strong attempts');
  });

  it('a failed uprising ends the run in prison or exile', () => {
    for (let i = 0; i < 20; i++) {
      let s = leader(`fail-${i}`);
      s = { ...s, powerBases: { army: 0, police: 100, elites: 0, street: 50, foreign: 50 }, stats: { ...s.stats, stability: 90 } };
      s = doAll(s, [['launchUprising']]);
      if (s.meta.ended) {
        expect(['crushed', 'exiled']).toContain(s.meta.ended.reason);
        expect(['detained', 'exiled']).toContain(s.characters[s.meta.playerId]!.status);
        return;
      }
    }
    throw new Error('every hopeless uprising succeeded');
  });
});
