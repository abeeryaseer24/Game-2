import { beforeAll, describe, expect, it } from 'vitest';
import { advance, createGame, step } from '../../src/engine';
import type { GameState } from '../../src/engine/types';
import { registerPacks } from '../../src/packs';

beforeAll(registerPacks);

const newRep = (seed = 'pipe') => createGame({ countryId: 'us', partyId: 'rep', mode: 'presentDay', seed });

/** Advance one day at a time, auto-dismissing decisions, to reach a target day. */
function forceDays(s: GameState, n: number): GameState {
  let cur = s;
  for (let i = 0; i < n; i++) {
    cur = { ...cur, pending: [] };
    cur = advance(cur, 'day').state;
  }
  return cur;
}

describe('advance', () => {
  it('a skip equals the same number of single days', () => {
    for (const seed of ['eq-1', 'eq-2', 'eq-3']) {
      const s = newRep(seed);
      const month = advance(s, 'month');
      let days = s;
      for (let i = 0; i < month.daysAdvanced; i++) days = advance(days, 'day').state;
      expect(days).toEqual(month.state);
    }
  });

  it('never mutates its input', () => {
    const s = newRep();
    const snapshot = JSON.stringify(s);
    advance(s, 'month');
    expect(JSON.stringify(s)).toBe(snapshot);
  });

  it('refuses to move while a decision is waiting', () => {
    let s = newRep('wait');
    let res = advance(s, 'month');
    for (let i = 0; i < 40 && res.stoppedBy !== 'decision'; i++) {
      s = { ...res.state, pending: [] };
      res = advance(s, 'month');
    }
    expect(res.stoppedBy).toBe('decision');
    const blocked = advance(res.state, 'week');
    expect(blocked.stoppedBy).toBe('pendingDecision');
    expect(blocked.daysAdvanced).toBe(0);
    expect(blocked.state).toBe(res.state);
  });

  it('stops a skip on the day a decision fires', () => {
    let s = newRep('stop');
    for (let i = 0; i < 60; i++) {
      const res = advance(s, 'week');
      if (res.stoppedBy === 'decision') {
        const p = res.state.pending.at(-1)!;
        expect(p.firedDay).toBe(res.state.meta.day);
        expect(res.daysAdvanced).toBeLessThanOrEqual(7);
        return;
      }
      s = { ...res.state, pending: [] };
    }
    throw new Error('no decision fired in 60 weeks');
  });

  it('refills the week on Monday, carrying up to three unused slots', () => {
    let s = newRep('ap');
    s = step(s, { type: 'speech' }).state;
    expect(s.stats.ap).toBe(8);
    expect(s.meta.date).toBe('2026-12-01');
    s = forceDays(s, 5);
    expect(s.meta.date).toBe('2026-12-06');
    expect(s.stats.ap).toBe(8);
    s = forceDays(s, 1);
    expect(s.meta.date).toBe('2026-12-07');
    expect(s.stats.ap).toBe(13);
    s = { ...s, stats: { ...s.stats, ap: 1 } };
    s = forceDays(s, 7);
    expect(s.stats.ap).toBe(11);
  });

  it('skips land on Monday and on the first of the month', () => {
    let s = newRep('skip');
    s = advance(s, 'week').state;
    if (!s.pending.some((p) => p.interrupt)) expect(s.meta.date).toBe('2026-12-07');
    const m = advance(newRep('skip2'), 'month');
    if (m.stoppedBy === null) expect(m.state.meta.date).toBe('2027-01-01');
  });

  it('ends the run when the party removes you', () => {
    const s = newRep();
    s.stats.leadershipSecurity = 0;
    const res = advance(s, 'month');
    expect(res.stoppedBy).toBe('ended');
    expect(res.state.meta.ended?.reason).toBe('removedByParty');
    expect(advance(res.state, 'day').daysAdvanced).toBe(0);
    expect(step(res.state, { type: 'speech' }).error).toMatch(/ended/);
  });

  it('ends a presidency at the two-term limit', () => {
    const s = newRep();
    s.meta.startDate = '2033-01-19';
    s.meta.date = '2033-01-19';
    const res = advance(s, 'day');
    expect(res.state.meta.ended?.reason).toBe('termLimit');
  });

  it('writes a day-stamped log', () => {
    let s = newRep('log');
    const res = advance(s, 'month');
    s = res.state;
    expect(res.log.length).toBeGreaterThan(0);
    for (const e of res.log) expect(e.day).toBeGreaterThan(0);
  });
});

describe('step', () => {
  it('returns the same state object on refusal', () => {
    const s = newRep();
    const res = step(s, { type: 'praise', params: { targetId: 'nobody' } });
    expect(res.error).toBeTruthy();
    expect(res.state).toBe(s);
  });

  it('answers a pending decision through choose', () => {
    let s = newRep('choose');
    let res = advance(s, 'month');
    for (let i = 0; i < 40 && res.stoppedBy !== 'decision'; i++) res = advance({ ...res.state, pending: [] }, 'month');
    s = res.state;
    const p = s.pending.find((x) => x.interrupt)!;
    let answered = false;
    for (let c = 0; c < 4 && !answered; c++) {
      const out = step(s, { type: 'choose', params: { pendingId: p.id, choice: c } });
      if (!out.error) {
        answered = true;
        expect(out.state.pending.find((x) => x.id === p.id)).toBeUndefined();
        expect(out.log.some((e) => e.kind === 'choice')).toBe(true);
      }
    }
    expect(answered).toBe(true);
  });
});
