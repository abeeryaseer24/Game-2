import { beforeAll, describe, expect, it } from 'vitest';
import { advance, createGame, step } from '../../src/engine';
import { introduce, projectBill } from '../../src/engine/congress';
import { memberYes } from '../../src/engine/members';
import type { GameState } from '../../src/engine/types';
import { registerPacks } from '../../src/packs';

beforeAll(registerPacks);

const rep = (seed = 'mem') => createGame({ countryId: 'us', partyId: 'rep', mode: 'presentDay', seed });
const flush = (s: GameState) => ({ ...s, stats: { ...s.stats, ap: 10, politicalCapital: 100 } });

describe('the 535', () => {
  it('seats 435 representatives and 100 senators matching the chamber totals', () => {
    const s = rep();
    const house = s.legislature.members.filter((m) => m.chamber === 'house');
    const senate = s.legislature.members.filter((m) => m.chamber === 'senate');
    expect(house).toHaveLength(435);
    expect(senate).toHaveLength(100);
    expect(house.filter((m) => m.party === 'rep')).toHaveLength(220);
    expect(senate.filter((m) => m.party === 'rep')).toHaveLength(53);
    expect(house.filter((m) => m.state === 'CA')).toHaveLength(52);
    expect(house.filter((m) => m.state === 'WY')).toHaveLength(1);
    expect(senate.filter((m) => m.state === 'TX')).toHaveLength(2);
    expect(new Set(s.legislature.members.map((m) => m.id)).size).toBe(535);
  });

  it('gives notable legislators a real seat under their own name', () => {
    const s = rep();
    const calderon = s.legislature.members.find((m) => m.characterId === 'dem-firebrand');
    expect(calderon?.name).toBe('Inez Calderon');
    expect(calderon?.chamber).toBe('house');
    const elder = s.legislature.members.find((m) => m.characterId === 'dem-elder');
    expect(elder?.chamber).toBe('senate');
  });

  it('records a roll call for every member', () => {
    const s = rep();
    const b = introduce(s, 'veterans', 'rep');
    const v = projectBill(s, b).find((x) => x.chamber === 'house')!;
    expect(v.roll).toHaveLength(535);
    expect(v.roll!.replace(/-/g, '')).toHaveLength(435);
  });

  it('a member from a deep-red seat leans toward right-wing bills', () => {
    const s = rep();
    const b = introduce(s, 'border', 'rep');
    const dems = s.legislature.members.filter((m) => m.party === 'dem' && m.chamber === 'house');
    const reddest = dems.reduce((a, m) => (m.lean > a.lean ? m : a));
    const bluest = dems.reduce((a, m) => (m.lean < a.lean ? m : a));
    expect(memberYes(s, reddest, b, { ideology: 0.7 })).toBeGreaterThan(memberYes(s, bluest, b, { ideology: 0.7 }));
  });

  it('working on and buying individual members moves them', () => {
    let s = flush(rep('buy'));
    s = step(s, { type: 'introduceBill', params: { billId: 'healthcare' } }).state;
    const b = Object.values(s.bills)[0]!;
    const target = s.legislature.members.find((m) => m.party === 'dem' && m.chamber === 'house')!;
    const before = memberYes(s, target, b, { ideology: -0.6 });
    s = step(flush(s), { type: 'whipMember', params: { billStateId: b.id, memberId: target.id } }).state;
    s = step(flush(s), { type: 'memberDeal', params: { billStateId: b.id, memberId: target.id } }).state;
    const after = memberYes(s, target, s.bills[b.id]!, { ideology: -0.6 });
    expect(after).toBeGreaterThan(before);
  });

  it('only your own side can be threatened with a primary', () => {
    const s = flush(rep('lean'));
    const theirs = s.legislature.members.find((m) => m.party === 'dem')!;
    expect(step(s, { type: 'leanOnMember', params: { memberId: theirs.id } }).error).toMatch(/own side/);
    const mine = s.legislature.members.find((m) => m.party === 'rep')!;
    const res = step(s, { type: 'leanOnMember', params: { memberId: mine.id } });
    expect(res.error).toBeNull();
    expect(res.state.legislature.members.find((m) => m.id === mine.id)!.loyalty).toBeGreaterThan(mine.loyalty);
  });

  it('elections replace the members who lose and keep the totals consistent', () => {
    let s = rep('swap');
    s = { ...s, meta: { ...s.meta, startDate: '2028-11-06', date: '2028-11-06', day: 0 }, stats: { ...s.stats, approval: 20 } };
    const beforeNames = new Set(s.legislature.members.map((m) => m.name));
    const res = advance(s, 'week');
    const after = res.state.legislature.members;
    const changed = after.filter((m) => !beforeNames.has(m.name)).length;
    expect(changed).toBeGreaterThan(20);
    const house = res.state.legislature.chambers.find((c) => c.id === 'house')!;
    expect(house.byParty.dem! + house.byParty.rep!).toBe(435);
    expect(after.filter((m) => m.chamber === 'house' && m.party === 'dem')).toHaveLength(house.byParty.dem!);
  });
});
