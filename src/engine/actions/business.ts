/** Actions on money: court a tycoon, regulate a company, nationalise it. */
import { tycoons } from '../business';
import { addPolicy } from '../economy';
import { addStat } from '../effects';
import { log } from '../log';
import { clamp, remember } from '../memory';
import type { Company, GameState } from '../types';
import { registerAction, target, targetError, type Params } from './registry';

function company(s: GameState, p: Params): Company | string {
  const co = typeof p.companyId === 'string' ? s.companies[p.companyId] : undefined;
  if (!co) return 'No such company.';
  if (co.status !== 'private') return `${co.name} is already in state hands.`;
  return co;
}

export function registerBusinessActions(): void {
  registerAction<{ targetId?: string }>({
    id: 'courtTycoon',
    label: 'Court a tycoon',
    cooldown: 21,
    roles: '*',
    cost: () => ({ ap: 2, pc: 0 }),
    validate: (s, p) => {
      const err = targetError(s, p);
      if (err) return err;
      return target(s, p).kind === 'tycoon' ? null : 'That is not someone with that kind of money.';
    },
    resolve: (s, p) => {
      const t = target(s, p);
      remember(t, s.meta.playerId, 'complimented', s.meta.day);
      remember(t, s.meta.playerId, 'favour', s.meta.day, 0.5);
      log(s, 'action', `A long dinner with ${t.name}. The wine is better than the conversation.`, { tags: ['action', 'business'], refs: [t.id] });
    },
  });

  registerAction<{ companyId?: string }>({
    id: 'regulate',
    label: 'Open an antitrust case',
    roles: ['head', 'juniorPartner'],
    cost: () => ({ ap: 2, pc: 4 }),
    validate: (s, p) => {
      const co = company(s, p);
      return typeof co === 'string' ? co : null;
    },
    resolve: (s, p) => {
      const co = company(s, p) as Company;
      co.value *= 0.9;
      const owner = s.characters[co.ownerId];
      if (owner) remember(owner, s.meta.playerId, 'insulted', s.meta.day);
      addStat(s, 'approval', 1);
      addPolicy(s, { label: `Antitrust: ${co.name}`, growth: -0.05, inflation: 0, deficit: 0, lagDays: 60, durationDays: 365 });
      log(s, 'action', `Regulators open a case against ${co.name}. Its shares fall a tenth by the close.`, { tags: ['action', 'business', 'regulate'], refs: [co.id, co.ownerId] });
    },
  });

  registerAction<{ companyId?: string }>({
    id: 'nationalise',
    label: 'Nationalise a company',
    roles: ['head'],
    dark: true,
    cost: () => ({ ap: 3, pc: 15 }),
    validate: (s, p) => {
      const co = company(s, p);
      return typeof co === 'string' ? co : null;
    },
    resolve: (s, p) => {
      const co = company(s, p) as Company;
      co.status = 'nationalised';
      const owner = s.characters[co.ownerId];
      if (owner) remember(owner, s.meta.playerId, 'betrayed', s.meta.day);
      for (const t of tycoons(s)) if (t.id !== co.ownerId) remember(t, s.meta.playerId, 'threatened', s.meta.day, 0.5);
      addStat(s, 'treasury', co.value * 0.1);
      addPolicy(s, { label: `Nationalisation: ${co.name}`, growth: -0.3, inflation: 0.1, deficit: 0, lagDays: 30, durationDays: 365 });
      s.powerBases.foreign = clamp(0, 100, s.powerBases.foreign - 10);
      s.powerBases.elites = clamp(0, 100, s.powerBases.elites - 15);
      log(s, 'action', `${co.name} passes into state ownership by decree. ${owner?.name ?? 'Its owner'} learns of it from the news.`, {
        tags: ['action', 'business', 'nationalise', 'dark'],
        refs: [co.id, co.ownerId],
      });
    },
  });
}
