import { beforeAll, describe, expect, it } from 'vitest';
import { createGame, lintStorylets } from '../../src/engine';
import { registerPacks } from '../../src/packs';
import { US_PACK } from '../../src/packs/us/pack';

beforeAll(registerPacks);

/** Surnames of real public figures that must never appear, authored or generated. Extend as needed. */
const REAL = [
  'trump', 'biden', 'harris', 'obama', 'clinton', 'bush', 'pence', 'vance', 'pelosi', 'schumer', 'mcconnell',
  'jeffries', 'thune', 'desantis', 'newsom', 'sanders', 'warren', 'ocasio', 'rubio', 'cruz', 'haley', 'romney',
  'buttigieg', 'hegseth', 'whitmer', 'shapiro', 'scalise', 'mccarthy', 'graham', 'manchin', 'sinema', 'fetterman',
  'musk', 'huang', 'bezos', 'zuckerberg', 'murdoch', 'altman', 'thiel', 'koch', 'soros', 'rogan', 'carlson', 'maddow',
  'kimmel', 'colbert', 'fallon', 'swift', 'roberts', 'sotomayor', 'kavanaugh', 'carter', 'reagan', 'osteen', 'fain',
  'brady', 'kelce', 'mahomes', 'lebron', 'mcgregor', 'biles', 'pulisic', 'rapinoe', 'goodell', 'mickelson', 'dimon', 'bourla', 'powell',
];

describe('US pack', () => {
  it('passes the storylet linter', () => {
    expect(lintStorylets(US_PACK.storylets)).toEqual([]);
  });

  it('makes a Republican player President and a Democrat the Senate Minority Leader', () => {
    const r = createGame({ countryId: 'us', partyId: 'rep', mode: 'presentDay', seed: 'a' });
    expect(r.meta.role).toBe('head');
    expect(r.characters[r.meta.playerId]!.post).toBe('President of the United States');
    expect(r.characters[r.meta.playerId]!.kind).toBe('player');

    const d = createGame({ countryId: 'us', partyId: 'dem', mode: 'presentDay', seed: 'a' });
    expect(d.meta.role).toBe('opposition');
    expect(d.characters[d.meta.playerId]!.post).toBe('Senate Minority Leader');
    expect(d.characters['rep-leader']!.post).toBe('President of the United States');
    expect(d.characters['rep-leader']!.kind).toBe('partyFigure');
  });

  it('flags New Election runs for the opening election', () => {
    const s = createGame({ countryId: 'us', partyId: 'dem', mode: 'newElection', seed: 'a' });
    expect(s.flags.openingElectionPending).toBe(true);
  });

  it('produces plain JSON state', () => {
    const s = createGame({ countryId: 'us', partyId: 'rep', mode: 'presentDay', seed: 'json' });
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });

  it('is deterministic per seed and varies across seeds', () => {
    const a = createGame({ countryId: 'us', partyId: 'rep', mode: 'presentDay', seed: 'x' });
    const b = createGame({ countryId: 'us', partyId: 'rep', mode: 'presentDay', seed: 'x' });
    const c = createGame({ countryId: 'us', partyId: 'rep', mode: 'presentDay', seed: 'y' });
    expect(a).toEqual(b);
    expect(a.characters['rep-treasury']!.traits).not.toEqual(c.characters['rep-treasury']!.traits);
  });

  it('uses no real politicians’ names, authored or generated', () => {
    for (const seed of ['n1', 'n2', 'n3', 'n4', 'n5']) {
      const s = createGame({ countryId: 'us', partyId: 'rep', mode: 'presentDay', seed });
      const names = Object.values(s.characters).map((c) => c.name.toLowerCase());
      for (const n of names) for (const real of REAL) expect(n.split(/[\s-]+/)).not.toContain(real);
      expect(new Set(names).size).toBe(names.length);
    }
  });

  it('rejects an unknown party or country', () => {
    expect(() => createGame({ countryId: 'us', partyId: 'whig', mode: 'presentDay', seed: 'a' })).toThrow(/whig/);
    expect(() => createGame({ countryId: 'atlantis', partyId: 'rep', mode: 'presentDay', seed: 'a' })).toThrow(/atlantis/);
  });
});
