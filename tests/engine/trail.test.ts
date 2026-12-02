import { beforeAll, describe, expect, it } from 'vitest';
import { advance, createGame, step } from '../../src/engine';
import { nationalShare, unitShare } from '../../src/engine/elections';
import { getPack } from '../../src/engine/pack';
import { rng } from '../../src/engine/rng';
import { addBounce, applyConvention, bounceFor, mateShortlist, pickRunningMate, rememberIncomingDeputy, startDebate, tickTrail } from '../../src/engine/trail';
import type { GameState } from '../../src/engine/types';
import { registerPacks } from '../../src/packs';

beforeAll(registerPacks);

/** A Democratic run on the eve of the 2028 general election, with both nominees chosen. */
function nominee(seed = 'tr'): GameState {
  const s = createGame({ countryId: 'us', partyId: 'dem', mode: 'presentDay', seed });
  s.meta.date = '2028-07-01';
  s.meta.day = 900;
  s.campaign.nextElection = { date: '2028-11-07', kind: 'presidential' };
  s.campaign.nominees = { dem: s.meta.playerId, rep: 'rep-vp' };
  return s;
}
const unit = (s: GameState, id: string) => getPack('us').units.find((u) => u.id === id)!;

describe('running mates', () => {
  it('offers a shortlist from the party, and a pick moves the home state and the blocs', () => {
    const s = nominee();
    const list = mateShortlist(s, 'dem');
    expect(list.length).toBeGreaterThan(2);
    expect(list.every((c) => c.partyId === 'dem' && c.id !== s.meta.playerId)).toBe(true);
    const before = unitShare(s, unit(s, 'PA')).dem!;
    pickRunningMate(s, 'dem', 'dem-finance', rng(s.meta.rng));
    expect(s.campaign.runningMates.dem).toBe('dem-finance');
    expect(unitShare(s, unit(s, 'PA')).dem!).toBeGreaterThan(before);
  });

  it('can be chosen through the action, but not after the convention', () => {
    let s = nominee();
    const pick = mateShortlist(s, 'dem')[0]!;
    s = step(s, { type: 'pickRunningMate', params: { targetId: pick.id } }).state;
    expect(s.campaign.runningMates.dem).toBe(pick.id);
    s.flags['trail:conventionHeld'] = true;
    expect(step(s, { type: 'pickRunningMate', params: { targetId: pick.id } }).error).toMatch(/locked/);
  });

  it('the winner’s running mate is sworn in as Vice President on inauguration day', () => {
    const s = nominee();
    pickRunningMate(s, 'dem', 'dem-whip', rng(s.meta.rng));
    rememberIncomingDeputy(s, 'dem');
    s.meta.date = '2029-01-20';
    tickTrail(s, rng(s.meta.rng), []);
    expect(s.characters['dem-whip']!.post).toBe('Vice President');
    expect(s.characters['rep-vp']!.post).not.toBe('Vice President');
  });
});

describe('bounces and conventions', () => {
  it('a bounce lifts the national vote and fades to nothing', () => {
    const s = nominee();
    const base = nationalShare(s).dem!;
    addBounce(s, 'dem', 3, 30, 'test');
    expect(nationalShare(s).dem!).toBeCloseTo(base + 3, 0);
    s.meta.day += 15;
    expect(bounceFor(s, 'dem')).toBeCloseTo(1.5, 1);
    s.meta.day += 20;
    expect(bounceFor(s, 'dem')).toBe(0);
  });

  it('the convention speech choice gives a bounce', () => {
    const s = nominee();
    applyConvention(s, 'middle');
    expect(bounceFor(s, 'dem')).toBeGreaterThan(2);
  });
});

describe('debates', () => {
  it('stops time until the player has answered all three rounds, then moves the race', () => {
    let s = nominee();
    startDebate(s, 'The first presidential debate', [s.meta.playerId, 'rep-vp'], rng(s.meta.rng));
    expect(s.campaign.debate!.rounds).toHaveLength(3);
    expect(advance(s, 'day').stoppedBy).toBe('pendingDecision');
    for (let i = 0; i < 3; i++) s = step(s, { type: 'answerDebate', params: { approach: i === 0 ? 'record' : 'pivot' } }).state;
    expect(s.campaign.debate).toBeNull();
    expect(s.campaign.debates).toHaveLength(1);
    expect(s.campaign.debates[0]!.result!.snap).toBeGreaterThan(0);
    expect(s.campaign.bounces.length).toBeGreaterThan(0);
    expect(advance(s, 'day').daysAdvanced).toBe(1);
  });

  it('the calendar puts the player on stage on debate night', () => {
    const s = nominee();
    s.campaign.runningMates = { dem: 'dem-whip', rep: 'rep-state' };
    s.meta.date = '2028-09-29';
    const ints: { kind: string }[] = [];
    tickTrail(s, rng(s.meta.rng), ints as never);
    expect(s.campaign.debate?.label).toMatch(/first presidential/);
    expect(ints.some((i) => i.kind === 'election')).toBe(true);
  });

  it('runs the vice-presidential debate on its own', () => {
    const s = nominee();
    s.campaign.runningMates = { dem: 'dem-whip', rep: 'rep-state' };
    s.meta.date = '2028-10-06';
    tickTrail(s, rng(s.meta.rng), []);
    expect(s.campaign.debate).toBeNull();
    expect(s.campaign.debates.at(-1)?.label).toMatch(/vice-presidential/);
  });
});

describe('managers', () => {
  it('a data operation makes the same ad money go further', () => {
    const s = nominee();
    s.campaign.effort.PA = { ads: { dem: 20, rep: 20 }, offices: {}, rallies: {} };
    const even = unitShare(s, unit(s, 'PA')).dem!;
    s.campaign.managers.dem = 'data';
    expect(unitShare(s, unit(s, 'PA')).dem!).toBeGreaterThan(even);
  });
});
