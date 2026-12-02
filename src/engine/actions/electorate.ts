/** Courting voter blocs and choosing what the campaign is about. */
import { addFavour, setAgenda } from '../electorate';
import { answerDebate, hireManager, mateShortlist, pickRunningMate } from '../trail';
import type { DebateApproach, ManagerStyle } from '../types';
import { log } from '../log';
import { getPack } from '../pack';
import type { GameState } from '../types';
import { registerAction, type Params } from './registry';

function bloc(s: GameState, p: Params) {
  return getPack(s.meta.countryId).blocs?.find((b) => b.id === p.blocId);
}

export function registerElectorateActions(): void {
  registerAction<{ blocId?: string }>({
    id: 'courtBloc',
    label: 'Court a voter bloc',
    cooldown: 14,
    roles: '*',
    cost: () => ({ ap: 2, pc: 1 }),
    validate: (s, p) => {
      if (!s.electorate) return 'There are no blocs to court here.';
      if (!bloc(s, p)) return 'Choose a bloc.';
      if ((s.campaign.funds[s.meta.playerPartyId] ?? 0) < 3) return 'The campaign needs $3M for the outreach.';
      return null;
    },
    resolve: (s, p) => {
      const b = bloc(s, p)!;
      const me = s.meta.playerPartyId;
      s.campaign.funds[me] = (s.campaign.funds[me] ?? 0) - 3;
      s.campaign.spent[me] = (s.campaign.spent[me] ?? 0) + 3;
      // Each visit is worth less than the last while the goodwill is still fresh.
      const right = Object.values(s.parties).sort((a, c) => c.ideology - a.ideology)[0]!.id;
      const already = (s.electorate!.favour[b.id] ?? 0) * (me === right ? 1 : -1);
      addFavour(s, me, b.id, Math.max(0.3, 1.5 - Math.max(0, already) * 0.3));
      log(s, 'campaign', `You spend two days and three million dollars on ${b.label.toLowerCase()}: roundtables, local radio, targeted ads.`, { tags: ['campaign', 'bloc'] });
    },
  });

  registerAction<{ issueId?: string }>({
    id: 'setAgenda',
    label: 'Make it about one issue',
    cooldown: 21,
    roles: '*',
    cost: () => ({ ap: 2, pc: 2 }),
    validate: (s, p) => {
      if (!s.electorate) return 'Not available here.';
      if (typeof p.issueId !== 'string' || s.electorate.salience[p.issueId] === undefined) return 'Choose an issue.';
      return null;
    },
    resolve: (s, p) => setAgenda(s, p.issueId as string),
  });

  registerAction<{ targetId?: string }>({
    id: 'pickRunningMate',
    label: 'Choose a running mate',
    roles: '*',
    cooldown: 0,
    cost: () => ({ ap: 0, pc: 0 }),
    validate: (s, p) => {
      const me = s.meta.playerPartyId;
      if (s.campaign.nominees[me] !== s.meta.playerId) return 'Only once the nomination is yours.';
      if (s.flags['trail:conventionHeld']) return 'The ticket was locked at the convention.';
      if (!mateShortlist(s, me).some((c) => c.id === p.targetId)) return 'Choose someone from the shortlist.';
      return null;
    },
    resolve: (s, p, r) => pickRunningMate(s, s.meta.playerPartyId, p.targetId as string, r),
  });

  registerAction<{ style?: ManagerStyle }>({
    id: 'hireManager',
    label: 'Hire a campaign manager',
    roles: '*',
    cooldown: 60,
    cost: () => ({ ap: 0, pc: 0 }),
    validate: (s, p) => (p.style === 'data' || p.style === 'field' || p.style === 'message' ? null : 'Choose a kind of manager.'),
    resolve: (s, p) => hireManager(s, s.meta.playerPartyId, p.style as ManagerStyle),
  });

  registerAction<{ approach?: DebateApproach }>({
    id: 'answerDebate',
    label: 'Answer the moderator',
    roles: '*',
    cooldown: 0,
    cost: () => ({ ap: 0, pc: 0 }),
    validate: (s, p) => {
      if (!s.campaign.debate) return 'There is no debate tonight.';
      return ['record', 'attack', 'pivot', 'zinger'].includes(p.approach as string) ? null : 'Choose how to answer.';
    },
    resolve: (s, p, r) => {
      answerDebate(s, p.approach as DebateApproach, r);
    },
  });
}
