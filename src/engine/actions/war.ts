/**
 * Running a war, paying for things, and the home front. None of it locks while
 * the shooting goes on. Orders that are the President's alone (escalate, pull
 * back, blockade, talk, withdraw) cost time, not capital: their price is paid in
 * money, lives and approval. Capital is for asking others: Congress, allies, the enemy.
 */
import { addStat } from '../effects';
import { log } from '../log';
import { activeProgramme, cancelProgramme, launchProgramme, programmeDef, routeBlocked } from '../programmes';
import type { FundingRoute, GameState, War } from '../types';
import { backchannel, censorCoverage, deescalate, escalate, openWars, rallyCoalition, seekAuthorization, seekPeace, setBlockade, warPowersVote, warWith, withdraw } from '../war';
import { registerAction, type Params } from './registry';

const ROUTES: FundingRoute[] = ['congress', 'treasury', 'emergency'];

function war(s: GameState, p: Params): War | string {
  const id = p.nationId;
  if (typeof id !== 'string') return openWars(s).length ? 'Choose which war.' : 'You are not at war.';
  return warWith(s, id) ?? 'You are not at war with them.';
}
const warErr = (s: GameState, p: Params) => {
  const w = war(s, p);
  return typeof w === 'string' ? w : null;
};
const theWar = (s: GameState, p: Params) => war(s, p) as War;

/** Some orders need time to take effect before they can be changed again. */
const COOLDOWN = 14;
function cooling(s: GameState, w: War, key: string): string | null {
  const last = s.flags[`war:${w.id}:${key}`];
  if (typeof last !== 'number') return null;
  const left = COOLDOWN - (s.meta.day - last);
  return left > 0 ? `The last order is still being carried out. Wait ${left} more ${left === 1 ? 'day' : 'days'}.` : null;
}
const mark = (s: GameState, w: War, key: string) => {
  s.flags[`war:${w.id}:${key}`] = s.meta.day;
};

export function registerWarActions(): void {
  registerAction<{ nationId?: string }>({
    id: 'escalateWar',
    label: 'Escalate the war',
    roles: ['head'],
    cost: () => ({ ap: 2, pc: 0 }),
    validate: (s, p) => warErr(s, p) ?? (theWar(s, p).level >= 4 ? 'The war is already at full mobilisation.' : cooling(s, theWar(s, p), 'level')),
    resolve: (s, p) => {
      mark(s, theWar(s, p), 'level');
      escalate(s, theWar(s, p));
    },
  });

  registerAction<{ nationId?: string }>({
    id: 'deescalateWar',
    label: 'Scale the war back',
    roles: ['head'],
    cost: () => ({ ap: 1, pc: 0 }),
    validate: (s, p) => warErr(s, p) ?? (theWar(s, p).level <= 1 ? 'It is already limited to strikes.' : cooling(s, theWar(s, p), 'level')),
    resolve: (s, p) => {
      mark(s, theWar(s, p), 'level');
      deescalate(s, theWar(s, p));
    },
  });

  registerAction<{ nationId?: string }>({
    id: 'seekWarAuthorization',
    label: 'Ask Congress to authorise the war',
    roles: ['head'],
    cost: () => ({ ap: 2, pc: 4 }),
    validate: (s, p) => warErr(s, p) ?? (theWar(s, p).authorized ? 'Congress has already authorised it.' : null),
    resolve: (s, p, r) => {
      seekAuthorization(s, theWar(s, p), r);
    },
  });

  registerAction<{ nationId?: string }>({
    id: 'toggleBlockade',
    label: 'Impose or lift a naval blockade',
    roles: ['head'],
    cost: () => ({ ap: 2, pc: 0 }),
    validate: warErr,
    resolve: (s, p) => {
      const w = theWar(s, p);
      setBlockade(s, w, !w.blockade);
    },
  });

  registerAction<{ nationId?: string }>({
    id: 'rallyCoalition',
    label: 'Ask allies to join the fight',
    roles: ['head'],
    cost: () => ({ ap: 2, pc: 3 }),
    validate: warErr,
    resolve: (s, p, r) => {
      rallyCoalition(s, theWar(s, p), r);
    },
  });

  registerAction<{ nationId?: string }>({
    id: 'backchannel',
    label: 'Open a back channel',
    roles: ['head'],
    cost: () => ({ ap: 1, pc: 0 }),
    validate: (s, p) => warErr(s, p) ?? cooling(s, theWar(s, p), 'talks'),
    resolve: (s, p, r) => {
      mark(s, theWar(s, p), 'talks');
      backchannel(s, theWar(s, p), r);
    },
  });

  registerAction<{ nationId?: string }>({
    id: 'seekCeasefire',
    label: 'Offer a ceasefire',
    roles: ['head'],
    cost: () => ({ ap: 2, pc: 2 }),
    validate: warErr,
    resolve: (s, p, r) => {
      seekPeace(s, theWar(s, p), r);
    },
  });

  registerAction<{ nationId?: string }>({
    id: 'withdrawForces',
    label: 'Bring the troops home',
    roles: ['head'],
    cost: () => ({ ap: 2, pc: 0 }),
    validate: warErr,
    resolve: (s, p) => withdraw(s, theWar(s, p)),
  });

  registerAction<{ nationId?: string }>({
    id: 'censorWar',
    label: 'Keep the coffins off the news',
    roles: ['head'],
    dark: true,
    cost: () => ({ ap: 1, pc: 3 }),
    validate: warErr,
    resolve: (s, p) => censorCoverage(s, theWar(s, p)),
  });

  registerAction({
    id: 'warBonds',
    label: 'Sell war bonds',
    roles: ['head'],
    cost: () => ({ ap: 1, pc: 0 }),
    validate: (s) => {
      if (!openWars(s).length) return 'Only in wartime.';
      const last = s.flags['war:bondsDay'];
      if (typeof last === 'number' && s.meta.day - last < 90) return `The last drive was ${s.meta.day - last} days ago. Wait until ${90 - (s.meta.day - last)} more have passed.`;
      return null;
    },
    resolve: (s) => {
      s.flags['war:bondsDay'] = s.meta.day;
      const tired = Math.max(...openWars(s).map((w) => w.weariness));
      const raised = Math.round(40 * (1 - tired / 150));
      addStat(s, 'treasury', raised);
      if (tired < 50) addStat(s, 'approval', 0.5);
      log(s, 'money', `A war bond drive raises $${raised}bn${tired >= 50 ? ', well short of the target' : ''}.`, { tags: ['money', 'war', 'bonds'] });
    },
  });

  registerAction<{ nationId?: string }>({
    id: 'forceWarPowersVote',
    label: 'Force a war-powers vote',
    roles: ['opposition', 'minorOpposition'],
    cost: () => ({ ap: 2, pc: 6 }),
    validate: (s, p) => {
      const id = p.nationId;
      if (typeof id !== 'string') return 'Choose which war.';
      return warWith(s, id) ? null : 'The country is not at war with them.';
    },
    resolve: (s, p, r) => {
      const w = warWith(s, p.nationId as string)!;
      const res = warPowersVote(s, w, r);
      if (res === 'failed') addStat(s, 'politicalCapital', -2);
      else addStat(s, 'approval', w.weariness > 40 ? 1.5 : -0.5);
    },
  });

  // ── Spending programmes ────────────────────────────────────────────────
  registerAction<{ programmeId?: string; route?: FundingRoute }>({
    id: 'fundProgramme',
    label: 'Fund a programme',
    roles: ['head'],
    cost: (s, p) => ({ ap: 2, pc: p.route === 'congress' ? 4 : p.route === 'emergency' ? 8 : 2 }),
    validate: (s, p) => {
      const def = typeof p.programmeId === 'string' ? programmeDef(s, p.programmeId) : undefined;
      if (!def) return 'Choose a programme.';
      if (!ROUTES.includes(p.route as FundingRoute)) return 'Choose how to pay for it.';
      if (activeProgramme(s, def.id)) return 'Already under way or built.';
      return routeBlocked(s, def, p.route as FundingRoute);
    },
    resolve: (s, p, r) => {
      launchProgramme(s, p.programmeId as string, p.route as FundingRoute, r);
    },
  });

  registerAction<{ programmeStateId?: string }>({
    id: 'cancelProgramme',
    label: 'Cancel a programme',
    roles: ['head'],
    cost: () => ({ ap: 1, pc: 2 }),
    validate: (s, p) => (typeof p.programmeStateId === 'string' && s.programmes[p.programmeStateId]?.status === 'building' ? null : 'Choose a programme under way.'),
    resolve: (s, p) => {
      cancelProgramme(s, p.programmeStateId as string);
    },
  });
}
