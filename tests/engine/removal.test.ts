import { beforeAll, describe, expect, it } from 'vitest';
import { advance, createGame, step } from '../../src/engine';
import { addFact } from '../../src/engine/facts';
import { syncChambers } from '../../src/engine/members';
import { activeRemoval, caseAgainst, openRemoval, projectRemoval, removalYes, tallyRemoval } from '../../src/engine/removal';
import { rng } from '../../src/engine/rng';
import { breakScandal } from '../../src/engine/scandals';
import { deputy, lineOfSuccession, presidentId, rotateChamberLeaders, succeed } from '../../src/engine/succession';
import type { GameState } from '../../src/engine/types';
import { registerPacks } from '../../src/packs';

beforeAll(registerPacks);

const game = (party: 'rep' | 'dem', seed = 'rm') => createGame({ countryId: 'us', partyId: party, mode: 'presentDay', seed });
const flush = (s: GameState) => ({ ...s, stats: { ...s.stats, ap: 10, politicalCapital: 100 } });

/** A grave scandal about `who`, already at hearings with strong evidence. */
function scandalise(s: GameState, who: string, severity = 0.9, evidence = 0.9): void {
  const f = addFact(s, { subjectId: who, kind: 'abuseOfOffice', summary: 'the pressure campaign on state election officials', severity, evidence, knownBy: [], implicates: [who] });
  const sc = breakScandal(s, f, rng(s.meta.rng));
  sc.stage = 'hearings';
  sc.stageDay = s.meta.day + 400;
  sc.heat = 90;
}

/** Hands the House to `party` by flipping the most marginal seats. */
function flipHouse(s: GameState, party: string, seats = 240): void {
  const house = s.legislature.members.filter((m) => m.chamber === 'house').sort((a, b) => Math.abs(a.lean) - Math.abs(b.lean));
  let have = house.filter((m) => m.party === party).length;
  for (const m of house) {
    if (have >= seats) break;
    if (m.party !== party) {
      m.party = party;
      have++;
    }
  }
  syncChambers(s);
}

function answerAll(s: GameState, choice = 0): GameState {
  let cur = s;
  for (const p of [...cur.pending]) cur = step(flush(cur), { type: 'choose', params: { pendingId: p.id, choice } }).state;
  return cur;
}

describe('succession', () => {
  it('lists the line of succession from the pack', () => {
    const s = game('rep');
    const line = lineOfSuccession(s);
    expect(line[0]).toEqual({ post: 'Vice President', id: 'rep-vp' });
    expect(line[1]!.id).toBe('rep-speaker');
    expect(line[2]!.id).toBe('rep-protem');
  });

  it('swears in the Vice President and fills the vice-presidency when a computer-run President leaves', () => {
    const s = game('dem');
    expect(presidentId(s)).toBe('rep-leader');
    expect(succeed(s, 'death')).toBe('rep-vp');
    expect(s.characters['rep-leader']!.status).toBe('dead');
    expect(s.characters['rep-vp']!.post).toBe('President of the United States');
    expect(presidentId(s)).toBe('rep-vp');
    expect(deputy(s)?.partyId).toBe('rep');
  });

  it('moves the gavel when the House changes hands', () => {
    const s = game('rep');
    flipHouse(s, 'dem');
    rotateChamberLeaders(s);
    expect(s.characters['dem-house']!.post).toBe('Speaker of the House');
    expect(s.characters['rep-speaker']!.post).toBe('House Minority Leader');
  });
});

describe('impeachment', () => {
  it('builds a case from scandals and dark deeds', () => {
    const s = game('rep');
    expect(caseAgainst(s, s.meta.playerId).strength).toBe(0);
    scandalise(s, s.meta.playerId);
    const c = caseAgainst(s, s.meta.playerId);
    expect(c.strength).toBeGreaterThan(0.6);
    expect(c.articles.length).toBeGreaterThan(0);
  });

  it('the President’s own party is far less likely to vote to remove, and whipping moves members', () => {
    const s = game('rep');
    scandalise(s, s.meta.playerId, 0.7, 0.7);
    const rem = openRemoval(s, 'impeachment', s.meta.playerId, 'defend', rng(s.meta.rng));
    const own = s.legislature.members.find((m) => m.party === 'rep' && m.chamber === 'house')!;
    const other = s.legislature.members.find((m) => m.party === 'dem' && m.chamber === 'house')!;
    expect(removalYes(s, rem, own)).toBeLessThan(removalYes(s, rem, other));
    const before = removalYes(s, rem, own);
    rem.whip = 3;
    rem.memberWhip.push(own.id);
    expect(removalYes(s, rem, own)).toBeLessThan(before);
  });

  it('a hostile House opens an inquiry against a scandal-hit President, and it runs to a verdict', () => {
    let s = game('rep', 'imp');
    flipHouse(s, 'dem');
    scandalise(s, s.meta.playerId);
    let verdict: string | null = null;
    for (let i = 0; i < 40 && !verdict && !s.meta.ended; i++) {
      s = answerAll(advance(flush(s), 'week').state);
      verdict = s.removals.at(-1)?.outcome ?? null;
    }
    const last = s.removals.at(-1)!;
    expect(last).toBeTruthy();
    expect(last.kind).toBe('impeachment');
    expect(verdict).not.toBeNull();
    if (verdict !== 'dropped') expect(last.votes.length).toBeGreaterThan(0);
    if (verdict === 'convicted') expect(s.meta.ended?.reason).toBe('removedFromOffice');
  });

  it('conviction needs two-thirds of the Senate', () => {
    const s = game('rep');
    scandalise(s, s.meta.playerId);
    const rem = openRemoval(s, 'impeachment', s.meta.playerId, 'defend', rng(s.meta.rng));
    rem.stage = 'trial';
    const v = tallyRemoval(s, rem, 'senate', null);
    expect(v.needed).toBe(67);
    expect(projectRemoval(s, rem)[0]!.chamber).toBe('senate');
  });

  it('the opposition can move to impeach, and a conviction makes the Vice President President', () => {
    let s = flush(game('dem', 'opp'));
    expect(step(s, { type: 'pushImpeachment' }).error).toMatch(/no case/i);
    scandalise(s, 'rep-leader', 1, 1);
    flipHouse(s, 'dem', 300);
    for (const m of s.legislature.members.filter((x) => x.chamber === 'senate' && x.party === 'rep').slice(0, 40)) m.party = 'dem';
    syncChambers(s);
    const res = step(s, { type: 'pushImpeachment' });
    expect(res.error).toBeNull();
    s = res.state;
    expect(activeRemoval(s)?.side).toBe('prosecute');
    for (let i = 0; i < 20 && activeRemoval(s); i++) s = answerAll(advance(flush(s), 'week').state);
    expect(s.removals.at(-1)!.outcome).toBe('convicted');
    expect(presidentId(s)).toBe('rep-vp');
    expect(s.meta.ended).toBeNull();
  });

  it('resigning ends the run and the Vice President takes over', () => {
    const s = flush(game('rep'));
    expect(step(s, { type: 'resignOffice' }).error).not.toBeNull();
    scandalise(s, s.meta.playerId);
    openRemoval(s, 'impeachment', s.meta.playerId, 'defend', rng(s.meta.rng));
    const res = step(s, { type: 'resignOffice' });
    expect(res.error).toBeNull();
    expect(res.state.meta.ended?.reason).toBe('resigned');
    expect(res.state.characters['rep-vp']!.post).toBe('President of the United States');
  });
});

describe('the 25th Amendment', () => {
  it('a contested declaration rarely reaches two-thirds of both chambers', () => {
    const s = game('rep');
    const rem = openRemoval(s, 'twentyFifth', s.meta.playerId, 'defend', rng(s.meta.rng));
    expect(rem.stage).toBe('contest');
    const votes = projectRemoval(s, rem);
    expect(votes).toHaveLength(2);
    expect(votes.every((v) => v.passed)).toBe(false);
  });

  it('firing the signatories collapses the declaration', () => {
    let s = flush(game('rep', 'purge'));
    for (const c of Object.values(s.characters)) {
      if (c.kind === 'minister' && c.partyId === 'rep') c.memory.push({ about: s.meta.playerId, kind: 'humiliated', weight: 1, day: 0, halfLife: 999 });
    }
    openRemoval(s, 'twentyFifth', s.meta.playerId, 'defend', rng(s.meta.rng));
    s.queue.push({ id: 'q', fireDay: s.meta.day + 1, cast: {}, storylet: 'twenty-fifth' });
    s = advance(s, 'day').state;
    const p = s.pending.find((x) => x.storyletId === 'twenty-fifth');
    expect(p).toBeTruthy();
    s = step(flush(s), { type: 'choose', params: { pendingId: p!.id, choice: 1 } }).state;
    expect(s.removals.at(-1)!.outcome).toBe('restored');
    expect(s.meta.ended).toBeNull();
  });
});
