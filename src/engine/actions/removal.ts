/** Impeachment, the 25th Amendment and the vice-presidency, from the player's side of the desk. */
import { confirmationVote } from '../agencies';
import { addStat } from '../effects';
import { log } from '../log';
import { remember } from '../memory';
import { activeRemoval, caseAgainst, pushImpeachment, resignOffice } from '../removal';
import { deputy, deputyPost, presidentId } from '../succession';
import type { GameState } from '../types';
import { registerAction, target, targetError, type Params } from './registry';

function workable(s: GameState): string | null {
  const rem = activeRemoval(s);
  if (!rem) return 'No impeachment or removal is under way.';
  if (rem.side === 'none') return 'You have no side in this fight.';
  return null;
}

function memberFor(s: GameState, p: Params) {
  return typeof p.memberId === 'string' ? s.legislature.members.find((m) => m.id === p.memberId) : undefined;
}

export function registerRemovalActions(): void {
  registerAction({
    id: 'whipRemoval',
    label: 'Work the removal count',
    cooldown: 5,
    roles: '*',
    cost: () => ({ ap: 1, pc: 4 }),
    validate: (s) => workable(s),
    resolve: (s) => {
      const rem = activeRemoval(s)!;
      rem.whip += 1;
      log(s, 'removal', rem.side === 'defend' ? 'Your whips remind every member of your party what they owe you, and what you remember.' : 'Your whips keep the caucus together and go looking for defectors on the other side.', {
        tags: ['removal', 'whip'],
        refs: [rem.id],
      });
    },
  });

  registerAction<{ memberId?: string }>({
    id: 'lobbyOnRemoval',
    label: 'Work one member on removal',
    roles: '*',
    cost: () => ({ ap: 1, pc: 3 }),
    validate: (s, p) => {
      const err = workable(s);
      if (err) return err;
      const m = memberFor(s, p);
      if (!m) return 'Choose a member of Congress.';
      if (activeRemoval(s)!.memberWhip.includes(m.id)) return `You have already worked ${m.name}.`;
      return null;
    },
    resolve: (s, p) => {
      const rem = activeRemoval(s)!;
      const m = memberFor(s, p)!;
      rem.memberWhip.push(m.id);
      m.grudge = Math.max(-1, m.grudge - 0.05);
      log(s, 'removal', `You spend forty minutes on the phone with ${m.name} of ${m.state}.`, { tags: ['removal', 'lobby'], refs: [rem.id] });
    },
  });

  registerAction({
    id: 'pushImpeachment',
    label: 'Move to impeach the President',
    roles: ['opposition', 'minorOpposition'],
    cost: () => ({ ap: 3, pc: 10 }),
    validate: (s) => {
      if (activeRemoval(s)) return 'Proceedings are already under way.';
      const pres = presidentId(s);
      if (!pres) return 'There is no President to impeach.';
      if (caseAgainst(s, pres).strength < 0.2) return 'There is no case yet. You need a scandal with evidence behind it.';
      return null;
    },
    resolve: (s, _p, r) => {
      pushImpeachment(s, r);
    },
  });

  registerAction({
    id: 'resignOffice',
    label: 'Resign the presidency',
    cooldown: 0,
    roles: ['head'],
    cost: () => ({ ap: 0, pc: 0 }),
    validate: (s) => (activeRemoval(s)?.targetId === s.meta.playerId ? null : 'Only with removal proceedings against you.'),
    resolve: (s) => {
      const reason = resignOffice(s);
      s.meta.ended = { reason, day: s.meta.day };
    },
  });

  registerAction<{ targetId?: string }>({
    id: 'nominateDeputy',
    label: 'Nominate a vice-president',
    roles: ['head'],
    cost: () => ({ ap: 2, pc: 5 }),
    validate: (s, p) => {
      if (!deputyPost(s)) return 'This office does not exist here.';
      if (deputy(s)) return `${deputy(s)!.name} already holds the office.`;
      const err = targetError(s, p);
      if (err) return err;
      if (s.characters[p.targetId as string]!.partyId !== s.meta.playerPartyId) return 'Pick someone from your own party.';
      return null;
    },
    resolve: (s, p, r) => {
      const t = target(s, p);
      const post = deputyPost(s)!;
      const v = confirmationVote(s, t, r);
      if (!v.passed) {
        log(s, 'succession', `The Senate rejects ${t.name} for ${post}, ${v.yes} to ${v.no}.`, { tags: ['succession', 'rejected'], refs: [t.id] });
        addStat(s, 'politicalCapital', -3);
        return;
      }
      t.post = post;
      t.title = post;
      if (t.kind === 'legislator' || t.kind === 'partyFigure') t.kind = 'minister';
      remember(t, s.meta.playerId, 'promoted', s.meta.day);
      log(s, 'succession', `Congress confirms ${t.name} as ${post}, ${v.yes} to ${v.no} in the Senate.`, { tags: ['succession', 'deputy'], refs: [t.id] });
    },
  });
}
