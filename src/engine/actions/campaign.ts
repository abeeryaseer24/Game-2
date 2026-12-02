/** Campaign actions: ads, rallies, field offices, donors and interest groups. */
import { addStat } from '../effects';
import { allocate, effortFor, spend } from '../elections';
import { changeLine, LINE_LABEL, pressureFed } from '../finance';
import { log } from '../log';
import { clamp } from '../memory';
import { getPack } from '../pack';
import type { GameState } from '../types';
import { registerAction, type Params } from './registry';

function unitError(s: GameState, p: Params): string | null {
  const id = p.unitId;
  if (typeof id !== 'string') return 'Choose a state.';
  return getPack(s.meta.countryId).units.some((u) => u.id === id) ? null : 'No such state.';
}

const unitName = (s: GameState, id: string) => getPack(s.meta.countryId).units.find((u) => u.id === id)?.name ?? id;
const chest = (s: GameState) => s.campaign.funds[s.meta.playerPartyId] ?? 0;

export function registerFinanceActions(): void {
  registerAction<{ line?: string; delta?: number }>({
    id: 'proposeBudget',
    label: 'Propose a budget change',
    roles: ['head'],
    cost: () => ({ ap: 2, pc: 3 }),
    validate: (s, p) => {
      if (!s.budget) return 'There is no budget to change.';
      if (typeof p.line !== 'string' || !(p.line in s.budget.revenue || p.line in s.budget.spending) || p.line === 'interest') return 'Choose a line you can change.';
      const d = Number(p.delta);
      return Number.isFinite(d) && d !== 0 && Math.abs(d) <= 400 ? null : 'Change a line by up to $400bn.';
    },
    resolve: (s, p) => {
      const applied = changeLine(s, p.line as string, Number(p.delta));
      const verb = applied === Number(p.delta) ? 'passes' : 'waters down';
      log(s, 'congress', `Congress ${verb} your change to ${LINE_LABEL[p.line as string] ?? p.line}: ${applied > 0 ? '+' : ''}$${applied.toFixed(0)}bn a year.`, { tags: ['congress', 'budget'] });
    },
  });

  registerAction({
    id: 'pressureFed',
    label: 'Lean on the Federal Reserve',
    roles: ['head'],
    dark: true,
    cost: () => ({ ap: 1, pc: 3 }),
    validate: (s) => (s.budget ? null : 'There is no central bank here.'),
    resolve: (s, _p, r) => {
      pressureFed(s, r);
    },
  });
}

export function registerCampaignActions(): void {
  registerAction<{ unitId?: string; amount?: number }>({
    id: 'runAds',
    label: 'Buy advertising in a state',
    cooldown: 0,
    roles: '*',
    cost: () => ({ ap: 1, pc: 0 }),
    validate: (s, p) => {
      const err = unitError(s, p);
      if (err) return err;
      const amount = Number(p.amount);
      if (!(amount > 0)) return 'Say how much to spend.';
      if (amount > chest(s)) return `The war chest holds $${chest(s).toFixed(1)}M.`;
      return null;
    },
    resolve: (s, p) => {
      spend(s.campaign, s.meta.playerPartyId, p.unitId as string, Number(p.amount));
      log(s, 'campaign', `$${Number(p.amount).toFixed(1)}M of advertising goes up in ${unitName(s, p.unitId as string)}.`, { tags: ['campaign', 'ads'] });
    },
  });

  registerAction<{ unitId?: string }>({
    id: 'holdRally',
    label: 'Hold a rally',
    cooldown: 7,
    roles: '*',
    cost: () => ({ ap: 2, pc: 0 }),
    validate: (s, p) => unitError(s, p),
    resolve: (s, p) => {
      const e = effortFor(s.campaign, p.unitId as string);
      const me = s.meta.playerPartyId;
      e.rallies[me] = (e.rallies[me] ?? 0) + 1;
      addStat(s, 'approval', 0.2);
      log(s, 'campaign', `A rally in ${unitName(s, p.unitId as string)}. The crowd is bigger than the fire marshal would like.`, { tags: ['campaign', 'rally'] });
    },
  });

  registerAction<{ unitId?: string }>({
    id: 'openOffice',
    label: 'Open field offices',
    cooldown: 0,
    roles: '*',
    cost: () => ({ ap: 1, pc: 0 }),
    validate: (s, p) => unitError(s, p) ?? (chest(s) < 2 ? 'Field offices cost $2M.' : null),
    resolve: (s, p) => {
      const me = s.meta.playerPartyId;
      const e = effortFor(s.campaign, p.unitId as string);
      e.offices[me] = (e.offices[me] ?? 0) + 1;
      s.campaign.funds[me] = chest(s) - 2;
      s.campaign.spent[me] = (s.campaign.spent[me] ?? 0) + 2;
      log(s, 'campaign', `Field offices open across ${unitName(s, p.unitId as string)}. Volunteers start knocking on doors.`, { tags: ['campaign', 'ground'] });
    },
  });

  registerAction({
    id: 'fundraiser',
    label: 'Host a fundraiser',
    cooldown: 14,
    roles: '*',
    cost: () => ({ ap: 2, pc: 0 }),
    resolve: (s, _p, r) => {
      const me = s.meta.playerPartyId;
      const amount = (3 + s.powerBases.elites / 15) * (0.8 + r.float() * 0.4);
      s.campaign.funds[me] = chest(s) + amount;
      s.campaign.raised[me] = (s.campaign.raised[me] ?? 0) + amount;
      log(s, 'campaign', `A fundraiser at a house with more bathrooms than guests raises $${amount.toFixed(1)}M.`, { tags: ['campaign', 'money'] });
    },
  });

  registerAction<{ groupId?: string }>({
    id: 'courtGroup',
    label: 'Court an interest group',
    cooldown: 21,
    roles: '*',
    cost: () => ({ ap: 1, pc: 1 }),
    validate: (s, p) => (typeof p.groupId === 'string' && s.campaign.groups[p.groupId] ? null : 'Choose a group.'),
    resolve: (s, p) => {
      const g = s.campaign.groups[p.groupId as string]!;
      g.relation = clamp(-1, 1, g.relation + 0.15);
      log(s, 'campaign', `You address the ${g.name} on ${g.issue}. They applaud in the right places.`, { tags: ['campaign', 'groups'], refs: [g.id] });
    },
  });

  registerAction<{ amount?: number }>({
    id: 'autoCampaign',
    label: 'Let the campaign manager spend',
    cooldown: 0,
    roles: '*',
    cost: () => ({ ap: 1, pc: 0 }),
    validate: (s, p) => {
      const amount = Number(p.amount);
      if (!(amount > 0)) return 'Say how much to spend.';
      return amount > chest(s) ? `The war chest holds $${chest(s).toFixed(1)}M.` : null;
    },
    resolve: (s, p) => {
      const targets = allocate(s, s.meta.playerPartyId, Number(p.amount));
      const names = targets.map((t) => unitName(s, t)).slice(0, 5).join(', ');
      log(s, 'campaign', targets.length ? `Your campaign manager spreads $${Number(p.amount).toFixed(1)}M across ${names}.` : 'Your campaign manager finds no close races worth the money.', {
        tags: ['campaign', 'ads'],
      });
    },
  });
}
