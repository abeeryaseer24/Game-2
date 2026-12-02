/** The electoral calendar, run once a day from the pipeline. */
import { applyElection, chooseAiNominee, otherParty, resolveElection, setupPrimary, tickInauguration, tickPrimary } from './elections';
import { opinion } from './memory';
import { log } from './log';
import { getPack } from './pack';
import { daysBetween } from './time';
import type { Interrupt } from './pipeline';
import type { Rng } from './rng';
import type { GameState } from './types';

/** Returns a run-ending reason when the player's career ends at the ballot box. */
export function runElectionDay(s: GameState, r: Rng, interrupts: Interrupt[]): string | null {
  const pack = getPack(s.meta.countryId);
  const c = s.campaign;
  const year = s.meta.date.slice(0, 4);
  const presidentialYear = c.nextElection.kind === 'presidential' && c.nextElection.date.startsWith(year);
  const me = s.meta.playerPartyId;
  const ai = otherParty(s, me);

  tickInauguration(s);

  // Nominations open on 2 January of a presidential year.
  if (presidentialYear && s.meta.date === `${year}-01-02` && !c.primary && !s.regime.electionsSuspended) {
    const rivals = Object.values(s.characters)
      .filter((x) => x.partyId === me && x.status === 'active' && x.id !== s.meta.playerId && (x.kind === 'partyFigure' || x.kind === 'legislator' || x.post === 'Vice President'))
      .filter((x) => x.title !== 'Former President')
      .sort((a, b) => b.traits.ambition - a.traits.ambition - (opinion(s, b.id, s.meta.playerId) - opinion(s, a.id, s.meta.playerId)));
    const termLimited = s.meta.role === 'head' && pack.termCapDays !== null && s.meta.termStart !== null && daysBetween(s.meta.termStart, c.nextElection.date) + 75 >= pack.termCapDays;
    if (termLimited) {
      // The party picks a successor; the outgoing president campaigns but is not on the ballot.
      const heir = rivals.find((x) => x.post === 'Vice President') ?? rivals[0];
      if (heir) c.nominees[me] = heir.id;
      interrupts.push({ kind: 'election', refId: null, text: 'You are term-limited. Your party chooses a successor.' });
    } else if (s.meta.role === 'head') {
      if (s.stats.leadershipSecurity < 35 && rivals[0]) {
        setupPrimary(s, pack, me, [rivals[0].id]);
        interrupts.push({ kind: 'election', refId: null, text: `${rivals[0].name} challenges you for the nomination.` });
      } else {
        c.nominees[me] = s.meta.playerId;
      }
    } else {
      setupPrimary(s, pack, me, rivals.slice(0, 2).map((x) => x.id));
      interrupts.push({ kind: 'election', refId: null, text: 'Primary season begins.' });
    }
    const aiNominee = chooseAiNominee(s, ai);
    if (aiNominee) c.nominees[ai] = aiNominee;
  }

  const primary = tickPrimary(s, r);
  if (primary) interrupts.push({ kind: 'election', refId: null, text: primary === 'won' ? 'You have the nomination.' : 'You lost the nomination.' });
  if (primary === 'lost') return 'lostPrimary';

  if (s.meta.date === c.nextElection.date && s.regime.electionsSuspended) {
    const next = pack.electionCalendar.find((x) => x.date > s.meta.date);
    if (next) c.nextElection = { date: next.date, kind: next.kind };
    log(s, 'election', 'Election day passes without a vote. The polling places stay locked.', { tags: ['election', 'suspended'] });
    s.powerBases.foreign = Math.max(0, s.powerBases.foreign - 10);
    s.powerBases.street = Math.min(100, s.powerBases.street + (s.meta.role === 'head' ? 0 : 10));
    return null;
  }
  if (s.meta.date === c.nextElection.date) {
    if (c.nextElection.kind === 'presidential') {
      c.nominees[me] ??= s.meta.playerId;
      c.nominees[ai] ??= chooseAiNominee(s, ai) ?? '';
    }
    const result = resolveElection(s, r);
    interrupts.push({ kind: 'election', refId: null, text: `Election night, ${result.date}.` });
    return applyElection(s, result);
  }
  return null;
}
