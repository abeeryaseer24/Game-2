/** Diplomacy: calls, trade, sanctions, strikes and ceasefires. */
import { call, ceasefire, setSanctions, setTrade, strike, type Approach } from '../diplomacy';
import { log } from '../log';
import { opinion } from '../memory';
import type { GameState, Nation } from '../types';
import { registerAction, type Params } from './registry';

const APPROACHES: Approach[] = ['compliment', 'ask', 'threaten', 'promise', 'insult'];

function nation(s: GameState, p: Params): Nation | string {
  const n = typeof p.nationId === 'string' ? s.nations[p.nationId] : undefined;
  if (!n) return 'Choose a country.';
  return n;
}

const err = (s: GameState, p: Params) => {
  const n = nation(s, p);
  return typeof n === 'string' ? n : null;
};

export function registerWorldActions(): void {
  registerAction<{ nationId?: string; approach?: Approach }>({
    id: 'phoneLeader',
    label: 'Call a foreign leader',
    roles: '*',
    cost: () => ({ ap: 1, pc: 0 }),
    validate: (s, p) => {
      const e = err(s, p);
      if (e) return e;
      if (!APPROACHES.includes(p.approach as Approach)) return 'Choose how to play the call.';
      if ((p.approach === 'ask' || p.approach === 'threaten') && s.meta.role !== 'head') return 'Only a head of government can make demands.';
      return null;
    },
    resolve: (s, p, r) => {
      const n = nation(s, p) as Nation;
      const line = call(s, n, p.approach as Approach, r);
      log(s, 'world', `Call with ${n.name}: ${line}`, { tags: ['world', 'call'], refs: [n.id, n.leaderId] });
    },
  });

  registerAction<{ nationId?: string }>({
    id: 'tradeDeal',
    label: 'Sign a trade deal',
    roles: ['head'],
    cost: () => ({ ap: 2, pc: 4 }),
    validate: (s, p) => {
      const n = nation(s, p);
      if (typeof n === 'string') return n;
      if (n.trade) return 'You already have a deal.';
      if (n.sanctioned || n.atWar) return 'Not while relations are this bad.';
      return opinion(s, n.leaderId, s.meta.playerId) > 0.2 ? null : `${s.characters[n.leaderId]?.name ?? 'Their leader'} is not warm enough to sign.`;
    },
    resolve: (s, p) => setTrade(s, nation(s, p) as Nation, true),
  });

  registerAction<{ nationId?: string }>({
    id: 'toggleSanctions',
    label: 'Impose or lift sanctions',
    roles: ['head'],
    cost: () => ({ ap: 2, pc: 3 }),
    validate: err,
    resolve: (s, p) => {
      const n = nation(s, p) as Nation;
      setSanctions(s, n, !n.sanctioned);
    },
  });

  registerAction<{ nationId?: string }>({
    id: 'militaryStrike',
    label: 'Order a military strike',
    roles: ['head'],
    dark: true,
    cost: () => ({ ap: 3, pc: 10 }),
    validate: (s, p) => {
      const n = nation(s, p);
      if (typeof n === 'string') return n;
      return n.atWar ? 'You are already at war with them.' : null;
    },
    resolve: (s, p, r) => strike(s, nation(s, p) as Nation, r),
  });

  registerAction<{ nationId?: string }>({
    id: 'seekCeasefire',
    label: 'Seek a ceasefire',
    roles: ['head'],
    cost: () => ({ ap: 2, pc: 5 }),
    validate: (s, p) => {
      const n = nation(s, p);
      if (typeof n === 'string') return n;
      return n.atWar ? null : 'You are not at war with them.';
    },
    resolve: (s, p) => ceasefire(s, nation(s, p) as Nation),
  });
}
