import { beforeAll, describe, expect, it } from 'vitest';
import { createGame, step } from '../../src/engine';
import { addFavour, blocSwing, creditParty, moodTargets, nationalBlocSwing, tickElectorateMonthly, unitBlocSwing } from '../../src/engine/electorate';
import { publishPoll, unitShare } from '../../src/engine/elections';
import { getPack } from '../../src/engine/pack';
import { rng } from '../../src/engine/rng';
import type { GameState } from '../../src/engine/types';
import { registerPacks } from '../../src/packs';

beforeAll(registerPacks);

const game = (party: 'rep' | 'dem' = 'rep', seed = 'el') => createGame({ countryId: 'us', partyId: party, mode: 'presentDay', seed });
const unit = (s: GameState, id: string) => getPack(s.meta.countryId).units.find((u) => u.id === id)!;

describe('electorate', () => {
  it('starts every issue at its baseline and every bloc even', () => {
    const s = game();
    expect(s.electorate).not.toBeNull();
    expect(s.electorate!.salience.prices).toBe(70);
    expect(Object.values(s.electorate!.mood).every((x) => x === 0)).toBe(true);
    expect(nationalBlocSwing(s)).toBe(0);
  });

  it('an issue rising in salience pulls different blocs different ways', () => {
    const s = game();
    s.electorate!.salience.abortion = 95;
    const t = moodTargets(s);
    expect(t.suburbanWomen!).toBeLessThan(0);
    expect(t.evangelical!).toBeGreaterThan(0);
  });

  it('inflation under a Republican president costs Republicans with voters who care about prices', () => {
    const s = game();
    s.economy.inflation = 7;
    for (let i = 0; i < 6; i++) tickElectorateMonthly(s);
    expect(s.electorate!.salience.prices!).toBeGreaterThan(85);
    expect(s.electorate!.mood.latino!).toBeLessThan(0);
    expect(s.electorate!.mood.rural!).toBeLessThan(0);
  });

  it('a law credits its sponsor on its issues and lifts the issue', () => {
    const s = game();
    creditParty(s, 'dem', { healthcare: 0.3 }, { seniors: 1 });
    expect(s.electorate!.record.healthcare!).toBeLessThan(0);
    expect(s.electorate!.salience.healthcare!).toBeGreaterThan(45);
    expect(blocSwing(s, 'seniors')).toBeLessThan(0);
  });

  it('a bloc moving lands hardest where that bloc lives', () => {
    const s = game();
    addFavour(s, 'dem', 'latino', 5);
    expect(unitBlocSwing(s, unit(s, 'NM'))).toBeLessThan(unitBlocSwing(s, unit(s, 'WV')));
    const before = game();
    expect(unitShare(s, unit(s, 'NM')).rep!).toBeLessThan(unitShare(before, unit(before, 'NM')).rep!);
  });

  it('courting a bloc costs money and wins goodwill for your side', () => {
    const s = game('dem');
    s.campaign.funds.dem = 20;
    const res = step(s, { type: 'courtBloc', params: { blocId: 'union' } });
    expect(res.error).toBeNull();
    expect(res.state.campaign.funds.dem).toBe(17);
    expect(blocSwing(res.state, 'union')).toBeLessThan(0);
  });

  it('making it about an issue raises it', () => {
    const s = game('dem');
    const res = step(s, { type: 'setAgenda', params: { issueId: 'healthcare' } });
    expect(res.error).toBeNull();
    expect(res.state.electorate!.salience.healthcare!).toBeGreaterThan(s.electorate!.salience.healthcare!);
  });

  it('polls carry crosstabs by bloc', () => {
    const s = game();
    publishPoll(s, rng(s.meta.rng));
    const p = s.campaign.polls.at(-1)!;
    expect(p.blocs?.evangelical).toBeGreaterThan(p.blocs!.black!);
  });
});
