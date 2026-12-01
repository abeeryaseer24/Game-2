/**
 * Player actions. Each action is static data plus a resolver; the registry
 * validates role, cost and target before anything changes.
 */
import type { Rng } from '../rng';
import { ACTION_META } from './params';
import { PC_FLOOR } from '../storylets';
import type { Character, GameState, Role } from '../types';

export type Params = Record<string, unknown>;

export interface ActionDef<P extends Params = Params> {
  id: string;
  label: string;
  roles: Role[] | '*';
  dark?: boolean;
  cost: (s: GameState, p: P) => { ap: number; pc: number };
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

/** PC below zero makes every action that takes time cost one more AP. */
export function effectiveCost(s: GameState, def: ActionDef, p: Params): { ap: number; pc: number } {
  const c = def.cost(s, p);
  return { ap: c.ap + (s.stats.politicalCapital < 0 && c.ap > 0 ? 1 : 0), pc: c.pc };
}

/** Role, run state and affordability: everything except parameter validation. */
function checkBasics(s: GameState, def: ActionDef, p: Params): string | null {
  if (s.meta.ended) return 'The run has ended.';
  if (def.roles !== '*' && !def.roles.includes(s.meta.role)) return 'Not available in your current role.';
  const cost = effectiveCost(s, def, p);
  if (s.stats.ap < cost.ap) return 'Not enough time left this week.';
  if (s.stats.politicalCapital - cost.pc < PC_FLOOR) return 'Not enough political capital.';
  return null;
}

export function checkAction(s: GameState, def: ActionDef, p: Params): string | null {
  if (s.meta.ended) return 'The run has ended.';
  return def.validate?.(s, p) ?? checkBasics(s, def, p);
}

/** Mutates `s`. Returns an error message and leaves `s` untouched when the action is refused. */
export function performAction(s: GameState, a: PlayerAction, r: Rng): string | null {
  const def = registry.get(a.type);
  if (!def) return `Unknown action "${a.type}".`;
  const p = a.params ?? {};
  const err = checkAction(s, def, p);
  if (err) return err;
  const cost = effectiveCost(s, def, p);
  s.stats.ap -= cost.ap;
  s.stats.politicalCapital -= cost.pc;
  def.resolve(s, p, r);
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
      cost: effectiveCost(s, def, {}),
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
