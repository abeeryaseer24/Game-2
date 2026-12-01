import { beforeAll, describe, expect, it } from 'vitest';
import { createGame } from '../../src/engine';
import { introduce } from '../../src/engine/congress';
import { memberYes } from '../../src/engine/members';
import { registerPacks } from '../../src/packs';
import { US_PACK } from '../../src/packs/us/pack';

beforeAll(registerPacks);

const rep = (seed = 'soc') => createGame({ countryId: 'us', partyId: 'rep', mode: 'presentDay', seed });

describe('business and lobbying', () => {
  it('every member has one to three funders', () => {
    const s = rep();
    for (const m of s.legislature.members) {
      expect(m.donors.length).toBeGreaterThanOrEqual(1);
      expect(m.donors.length).toBeLessThanOrEqual(3);
    }
  });

  it('home-state companies fund their own delegations more often', () => {
    const s = rep('home');
    const tx = s.legislature.members.filter((m) => m.state === 'TX');
    const ny = s.legislature.members.filter((m) => m.state === 'NY');
    const share = (ms: typeof tx, id: string) => ms.filter((m) => m.donors.includes(id)).length / ms.length;
    expect(share(tx, 'co-gulfstar')).toBeGreaterThan(share(ny, 'co-gulfstar'));
  });

  it("a member's donors pull their vote on bills they lobby", () => {
    const s = rep('pull');
    const b = introduce(s, 'climate', 'dem');
    const def = US_PACK.bills.find((x) => x.id === 'climate')!;
    expect(def.lobby?.['co-gulfstar']).toBe(-1);
    const m = { ...s.legislature.members.find((x) => x.party === 'dem')! };
    const clean = memberYes(s, { ...m, donors: [] }, b, def);
    const oily = memberYes(s, { ...m, donors: ['co-gulfstar'] }, b, def);
    expect(oily).toBeLessThan(clean);
  });

  it('every company has a headquarters state and a living owner', () => {
    const s = rep();
    for (const c of Object.values(s.companies)) {
      expect(c.hqState).toMatch(/^[A-Z]{2}$/);
      expect(s.characters[c.ownerId]?.status).toBe('active');
    }
  });
});

describe('sport and celebrity', () => {
  it('athletes are on the board, with their teams', () => {
    const s = rep();
    const athletes = Object.values(s.characters).filter((c) => c.kind === 'athlete');
    expect(athletes.length).toBeGreaterThanOrEqual(9);
    expect(s.characters['ath-kessler']!.bio).toMatch(/Ava Lune/);
  });
});
