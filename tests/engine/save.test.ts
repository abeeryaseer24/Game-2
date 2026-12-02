import { beforeAll, describe, expect, it } from 'vitest';
import { advance, createGame, step } from '../../src/engine';
import { deserialize, SAVE_FORMAT, SAVE_VERSION, SaveError, serialize } from '../../src/engine/save';
import type { GameState } from '../../src/engine/types';
import { registerPacks } from '../../src/packs';

beforeAll(registerPacks);

/** Plays forward, answering every decision by letting it lapse into its default. */
function play(s: GameState, days: number): GameState {
  let cur = s;
  let played = 0;
  while (played < days && !cur.meta.ended) {
    while (cur.campaign.debate) cur = step(cur, { type: 'answerDebate', params: { approach: 'record' } }).state;
    const res = advance(cur.pending.some((p) => p.interrupt) ? { ...cur, pending: cur.pending.map((p) => ({ ...p, interrupt: false })) } : cur, 'day');
    cur = res.state;
    played += res.daysAdvanced;
  }
  return cur;
}

describe('save format', () => {
  it('round-trips a played state and replays identically afterwards', () => {
    const s = play(createGame({ countryId: 'us', partyId: 'rep', mode: 'presentDay', seed: 'save-1' }), 90);
    const loaded = deserialize(serialize(s));
    expect(loaded).toEqual(s);
    expect(play(loaded, 30)).toEqual(play(s, 30));
  });

  it.each([
    ['garbage', 'not json at all', /not valid JSON/],
    ['an empty object', '{}', /not a Mandate save/],
    ['the wrong format tag', JSON.stringify({ format: 'other', version: 1, state: {} }), /not a Mandate save/],
    ['a newer version', JSON.stringify({ format: SAVE_FORMAT, version: 999, state: { meta: {}, stats: {} } }), /newer version/],
    ['a missing state', JSON.stringify({ format: SAVE_FORMAT, version: 1 }), /damaged/],
    ['a fractional version', JSON.stringify({ format: SAVE_FORMAT, version: 0.5, state: { meta: {}, stats: {} } }), /version/],
  ])('rejects %s with a readable SaveError', (_label, text, msg) => {
    expect(() => deserialize(text)).toThrow(SaveError);
    expect(() => deserialize(text)).toThrow(msg);
  });

  it('migrates an old envelope forward', () => {
    const s = createGame({ countryId: 'us', partyId: 'dem', mode: 'presentDay', seed: 'old' });
    const { promises: _dropped, ...v0state } = s;
    const v0 = JSON.stringify({ format: SAVE_FORMAT, version: 0, savedAt: s.meta.date, state: { ...v0state, meta: { ...s.meta, version: 0 } } });
    const loaded = deserialize(v0);
    expect(loaded.promises).toEqual([]);
    expect(loaded.meta.version).toBe(SAVE_VERSION);
  });

  it('upgrades a v1 save with democracy defaults', () => {
    const s = createGame({ countryId: 'us', partyId: 'rep', mode: 'presentDay', seed: 'v1' });
    const { companies: _c, powerBases: _p, regime: _r, ...rest } = s;
    const v1state = {
      ...rest,
      outlets: Object.fromEntries(Object.entries(s.outlets).map(([k, { banned: _b, ...o }]) => [k, o])),
      characters: Object.fromEntries(Object.entries(s.characters).map(([k, { bio: _bio, ...c }]) => [k, c])),
    };
    const loaded = deserialize(JSON.stringify({ format: SAVE_FORMAT, version: 1, savedAt: s.meta.date, state: v1state }));
    expect(loaded.regime.type).toBe('democracy');
    expect(loaded.powerBases.army).toBe(60);
    expect(loaded.companies).toEqual({});
    expect(Object.values(loaded.outlets).every((o) => o.banned === false)).toBe(true);
    expect(Object.values(loaded.characters).every((c) => c.bio === '')).toBe(true);
  });
});
