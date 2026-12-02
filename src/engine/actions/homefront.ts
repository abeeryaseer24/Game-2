/** The states, the quiet side of foreign policy, and the player's own health. */
import { replaceLeader } from '../diplomacy';
import { deployGuard, grantAid } from '../governors';
import { COVERT, runCovert, reaffirm, sellArms, type CovertOp } from '../intel';
import { releaseRecords, takeTimeOff } from '../personal';
import type { GameState, Nation } from '../types';
import { registerAction, type Params } from './registry';

function nation(s: GameState, p: Params): Nation | undefined {
  return typeof p.nationId === 'string' ? s.nations[p.nationId] : undefined;
}

export function registerHomefrontActions(): void {
  registerAction<{ aidId?: string }>({
    id: 'grantAid',
    label: 'Approve disaster aid',
    roles: ['head'],
    cooldown: 0,
    cost: () => ({ ap: 0, pc: 0 }),
    validate: (s, p) => (s.aidRequests.some((a) => a.id === p.aidId && a.status === 'open') ? null : 'Choose an open request for aid.'),
    resolve: (s, p) => {
      grantAid(s, p.aidId as string);
    },
  });

  registerAction<{ unitId?: string }>({
    id: 'deployGuard',
    label: 'Federalise a state’s National Guard',
    roles: ['head'],
    cooldown: 45,
    cost: () => ({ ap: 0, pc: 0 }),
    validate: (s, p) => (typeof p.unitId === 'string' && s.governors[p.unitId] ? null : 'Choose a state.'),
    resolve: (s, p, r) => deployGuard(s, p.unitId as string, r),
  });

  registerAction<{ nationId?: string; op?: CovertOp }>({
    id: 'covertOp',
    label: 'Order a covert operation',
    roles: ['head'],
    dark: true,
    cooldown: 60,
    cost: () => ({ ap: 0, pc: 0 }),
    validate: (s, p) => {
      const n = nation(s, p);
      if (!n) return 'Choose a country.';
      if (n.stance === 'ally') return 'Not against a treaty ally.';
      return p.op && p.op in COVERT ? null : 'Choose an operation.';
    },
    resolve: (s, p, r) => {
      runCovert(s, nation(s, p)!, p.op as CovertOp, r, replaceLeader);
    },
  });

  registerAction<{ nationId?: string }>({
    id: 'armsSale',
    label: 'Approve an arms sale',
    roles: ['head'],
    cooldown: 120,
    cost: () => ({ ap: 0, pc: 0 }),
    validate: (s, p) => {
      const n = nation(s, p);
      if (!n) return 'Choose a country.';
      if (n.stance === 'rival' || n.stance === 'adversary' || n.atWar || n.sanctioned) return `Congress would never allow arms for ${n.name}.`;
      return null;
    },
    resolve: (s, p) => sellArms(s, nation(s, p)!),
  });

  registerAction<{ nationId?: string }>({
    id: 'reaffirmAlliance',
    label: 'Reaffirm a treaty commitment',
    roles: ['head'],
    cooldown: 90,
    cost: () => ({ ap: 0, pc: 0 }),
    validate: (s, p) => (nation(s, p)?.treaty ? null : 'Choose a treaty ally.'),
    resolve: (s, p) => reaffirm(s, nation(s, p)!),
  });

  registerAction({
    id: 'takeTimeOff',
    label: 'Take a week off',
    roles: '*',
    cooldown: 60,
    cost: () => ({ ap: 0, pc: 0 }),
    resolve: (s) => takeTimeOff(s),
  });

  registerAction({
    id: 'releaseRecords',
    label: 'Release your medical records',
    roles: '*',
    cooldown: 365,
    cost: () => ({ ap: 0, pc: 0 }),
    validate: (s) => (s.personal.recordsPublic ? 'Your records are already public.' : null),
    resolve: (s) => releaseRecords(s),
  });
}
