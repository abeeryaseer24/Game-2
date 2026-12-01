import { beforeAll, describe, expect, it } from 'vitest';
import { advance, applyNameOverrides, createGame, parseNameFile } from '../../src/engine';
import { registerPacks } from '../../src/packs';

beforeAll(registerPacks);

const base = () => createGame({ countryId: 'us', partyId: 'rep', mode: 'presentDay', seed: 'names' });

describe('name file', () => {
  it('renames characters, companies, outlets and parties, and reports unknown ids', () => {
    const s = base();
    const { state, applied, unknown } = applyNameOverrides(s, {
      'ty-varn': 'Test Tycoon',
      'co-halcyon': 'Test Motors',
      ledger: 'The Test Times',
      dem: 'Test Party',
      'no-such-id': 'Nobody',
    });
    expect(state.characters['ty-varn']!.name).toBe('Test Tycoon');
    expect(state.companies['co-halcyon']!.name).toBe('Test Motors');
    expect(state.outlets.ledger!.name).toBe('The Test Times');
    expect(state.parties.dem!.name).toBe('Test Party');
    expect(applied).toHaveLength(4);
    expect(unknown).toEqual(['no-such-id']);
    expect(s.characters['ty-varn']!.name).toBe('Silas Varn');
  });

  it('changes names only, so the run plays out identically', () => {
    const plain = base();
    const renamed = createGame({ countryId: 'us', partyId: 'rep', mode: 'presentDay', seed: 'names', nameOverrides: { 'rep-ag': 'Someone Else' } });
    expect(renamed.characters['rep-ag']!.name).toBe('Someone Else');
    const a = advance(plain, 'month').state;
    const b = advance(renamed, 'month').state;
    expect(b.meta.rng).toEqual(a.meta.rng);
    expect(b.stats).toEqual(a.stats);
    expect(Object.keys(b.facts)).toEqual(Object.keys(a.facts));
  });

  it('parses a name file and rejects bad ones', () => {
    expect(parseNameFile('{"a":"  Name  ","b":"","c":3}')).toEqual({ a: 'Name' });
    expect(() => parseNameFile('nope')).toThrow(/JSON/);
    expect(() => parseNameFile('[1,2]')).toThrow(/object/);
  });
});
