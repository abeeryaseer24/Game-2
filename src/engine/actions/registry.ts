/**
 * Player actions. Each action is static data plus a resolver; the registry
 * checks role and target before anything changes.
 *
 * There is no pool of time or capital to spend. Instead each action, aimed at
 * a given target, can be repeated only after a short cooldown: a speech every
 * week, the same senator every few days. Everything else stays open at once.
 * The real price of an action is what it does: money, memories, facts, votes.
 */
import type { Rng } from '../rng';
import { ACTION_META } from './params';
import type { Character, GameState, Role } from '../types';

export type Params = Record<string, unknown>;

export interface ActionDef<P extends Params = Params> {
  id: string;
  label: string;
  roles: Role[] | '*';
  dark?: boolean;
  /** Legacy weight of the action; sets the default cooldown when none is given. */
  cost: (s: GameState, p: P) => { ap: number; pc: number };
  /** Days before the same action can be aimed at the same target again. */
  cooldown?: number | ((s: GameState, p: P) => number);
  validate?: (s: GameState, p: P) => string | null;
  resolve: (s: GameState, p: P, r: Rng) => void;
}

export interface PlayerAction {
  type: string;
  params?: Params;
}

const registry = new Map<string, ActionDef>();

export function registerAction<P extends Params>(def: ActionDef<P>): void {
  if (registry.has(def.id)) throw new Error(`action ${def.id} registered twice`);
  registry.set(def.id, def as unknown as ActionDef);
}

export function getAction(id: string): ActionDef | undefined {
  return registry.get(id);
}

export function allActions(): ActionDef[] {
  return [...registry.values()];
}

/** Parameters that name what an action is aimed at; the cooldown is per target. */
const TARGET_KEYS = ['targetId', 'nationId', 'memberId', 'billStateId', 'billId', 'unitId', 'blocId', 'issueId', 'programmeId', 'programmeStateId', 'groupId', 'companyId', 'outletId', 'agencyId', 'orderId', 'scandalId', 'factId', 'line'];

export function cooldownDays(s: GameState, def: ActionDef, p: Params): number {
  if (def.cooldown !== undefined) return typeof def.cooldown === 'number' ? def.cooldown : def.cooldown(s, p);
  const c = def.cost(s, p);
  return c.ap * 2 + Math.round(c.pc / 2);
}

function cooldownKey(def: ActionDef, p: Params): string {
  const k = TARGET_KEYS.find((key) => typeof p[key] === 'string');
  return k ? `cd:${def.id}:${p[k] as string}` : `cd:${def.id}`;
}

/** Days until this action can be taken again against this target (0 = now). */
export function readyIn(s: GameState, def: ActionDef, p: Params): number {
  const last = s.flags[cooldownKey(def, p)];
  if (typeof last !== 'number') return 0;
  return Math.max(0, last + cooldownDays(s, def, p) - s.meta.day);
}

/** Kept for callers that still ask: actions cost nothing to take. */
export function effectiveCost(_s: GameState, _def: ActionDef, _p: Params): { ap: number; pc: number } {
  return { ap: 0, pc: 0 };
}

function checkBasics(s: GameState, def: ActionDef, p: Params): string | null {
  if (s.meta.ended) return 'The run has ended.';
  if (def.roles !== '*' && !def.roles.includes(s.meta.role)) return 'Not available in your current role.';
  const wait = readyIn(s, def, p);
  if (wait > 0) return `Ready again in ${wait} ${wait === 1 ? 'day' : 'days'}.`;
  return null;
}

export function checkAction(s: GameState, def: ActionDef, p: Params): string | null {
  if (s.meta.ended) return 'The run has ended.';
  if (def.roles !== '*' && !def.roles.includes(s.meta.role)) return 'Not available in your current role.';
  return def.validate?.(s, p) ?? checkBasics(s, def, p);
}

/** Mutates `s`. Returns an error message and leaves `s` untouched when the action is refused. */
export function performAction(s: GameState, a: PlayerAction, r: Rng): string | null {
  const def = registry.get(a.type);
  if (!def) return `Unknown action "${a.type}".`;
  const p = a.params ?? {};
  const err = checkAction(s, def, p);
  if (err) return err;
  def.resolve(s, p, r);
  if (cooldownDays(s, def, p) > 0) s.flags[cooldownKey(def, p)] = s.meta.day;
  return null;
}

/** For menus: whether each action could be taken now, before a target is chosen. */
export function listActions(s: GameState) {
  return allActions().map((def) => {
    const reason = checkBasics(s, def, {});
    const meta = ACTION_META[def.id] ?? { group: 'people' as const, params: [] };
    return {
      id: def.id,
      label: def.label,
      dark: def.dark ?? false,
      group: meta.group,
      params: meta.params,
      cooldown: cooldownDays(s, def, {}),
      hidden: meta.hidden ?? false,
      available: reason === null,
      reason,
    };
  });
}

// Shared validation helpers for action files.
export function activeTarget(s: GameState, p: Params, key = 'targetId'): Character | string {
  const id = p[key];
  if (typeof id !== 'string') return 'Choose someone.';
  const c = s.characters[id];
  if (!c) return 'That person does not exist.';
  if (c.id === s.meta.playerId) return 'You cannot target yourself.';
  if (c.status !== 'active') return `${c.name} is out of reach.`;
  return c;
}

export function targetError(s: GameState, p: Params, key = 'targetId'): string | null {
  const t = activeTarget(s, p, key);
  return typeof t === 'string' ? t : null;
}

export function target(s: GameState, p: Params, key = 'targetId'): Character {
  const t = activeTarget(s, p, key);
  if (typeof t === 'string') throw new Error(t);
  return t;
}

export function playerPartyId(s: GameState): string | null {
  return s.characters[s.meta.playerId]?.partyId ?? null;
}

export function findOfficial(s: GameState): Character | undefined {
  return Object.values(s.characters).find((c) => c.kind === 'official' && c.status === 'active');
}
