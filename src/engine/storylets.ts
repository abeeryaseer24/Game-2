/**
 * Storylets: authored scenes that fire only when the world matches, cast
 * live characters into their roles, and hand the player a decision.
 */
import { applyEffects } from './effects';
import { newId } from './ids';
import { log } from './log';
import type { Rng } from './rng';
import { renderTemplate } from './templates';
import type { Character, CharacterKind, Effect, GameState, PendingDecision, Role } from './types';

export interface CastSpec {
  from: (s: GameState) => Character[];
  where?: (c: Character, s: GameState) => boolean;
  weight?: (c: Character, s: GameState) => number;
}

export interface Choice {
  label: string;
  cost?: { ap?: number; pc?: number };
  requires?: (s: GameState, cast: Record<string, string>) => boolean;
  effects: Effect[];
  outcome?: string;
}

export interface Storylet {
  id: string;
  countries: string[];
  roles: Role[] | '*';
  when?: (s: GameState) => boolean;
  weight?: (s: GameState) => number;
  cast?: Record<string, CastSpec>;
  cooldownDays?: number;
  once?: boolean;
  queuedOnly?: boolean;
  /** Fires only in extreme states (regime change, collapse). Excluded from reachability tests; still reported when dead. */
  rare?: boolean;
  interrupt?: boolean;
  expiresInDays?: number;
  defaultChoice?: number;
  title: string;
  text: string;
  choices: Choice[];
  /** News-only storylets (no choices) apply these immediately. */
  effects?: Effect[];
  /** Applied the moment the storylet fires, before the player chooses; bindAs names join the cast. */
  onFire?: Effect[];
  /** Fired by the hazard roll or a system, never by the daily random pick. */
  system?: boolean;
  /** Cast roles a system fills in when it fires this storylet. */
  provides?: string[];
}

export const STORYLET_DAILY_CHANCE = 0.12;
export const MAX_OPEN_DECISIONS = 2;
export const DEFAULT_EXPIRY_DAYS = 7;
export const DEFAULT_COOLDOWN_DAYS = 30;
export const PC_FLOOR = -50;

const active = (c: Character) => c.status === 'active';
const playerParty = (s: GameState) => s.characters[s.meta.playerId]?.partyId ?? null;

export const sel = {
  all: (s: GameState) => Object.values(s.characters).filter((c) => active(c) && c.id !== s.meta.playerId),
  kind: (k: CharacterKind) => (s: GameState) => sel.all(s).filter((c) => c.kind === k),
  party: (s: GameState) => sel.all(s).filter((c) => c.partyId === playerParty(s)),
  cabinet: (s: GameState) => sel.party(s).filter((c) => c.kind === 'minister' && c.post !== null),
  rivals: (s: GameState) => sel.party(s).filter((c) => c.goal.kind === 'becomeLeader'),
  journalists: (s: GameState) => sel.all(s).filter((c) => c.kind === 'journalist'),
  opponents: (s: GameState) => sel.all(s).filter((c) => c.partyId !== null && c.partyId !== playerParty(s)),
};

export function findStorylet(library: readonly Storylet[], id: string): Storylet | undefined {
  return library.find((st) => st.id === id);
}

function placeAllowed(s: GameState, st: Storylet): boolean {
  if (!st.countries.includes('*') && !st.countries.includes(s.meta.countryId)) return false;
  return st.roles === '*' || st.roles.includes(s.meta.role);
}

export function castRoles(
  s: GameState,
  st: Storylet,
  r: Rng,
  preset: Record<string, string> = {},
): Record<string, string> | null {
  const cast: Record<string, string> = { ...preset };
  const used = new Set(Object.values(cast));
  for (const [role, spec] of Object.entries(st.cast ?? {})) {
    const existing = cast[role];
    if (existing) {
      const c = s.characters[existing];
      if (c && c.status !== 'active') return null;
      continue;
    }
    const candidates = spec.from(s).filter((c) => active(c) && !used.has(c.id) && (!spec.where || spec.where(c, s)));
    const chosen = r.weighted(candidates, (c) => (spec.weight ? spec.weight(c, s) : 1));
    if (!chosen) return null;
    cast[role] = chosen.id;
    used.add(chosen.id);
  }
  return cast;
}

export function isEligible(s: GameState, st: Storylet): boolean {
  if (st.queuedOnly || st.system || !placeAllowed(s, st)) return false;
  const last = s.lastFired[st.id];
  if (last !== undefined) {
    if (st.once) return false;
    if (s.meta.day - last < (st.cooldownDays ?? DEFAULT_COOLDOWN_DAYS)) return false;
  }
  return st.when ? st.when(s) : true;
}

/** Queued storylets skip weights and cooldowns but still respect country, role and `when`. */
export function isEligibleQueued(s: GameState, st: Storylet): boolean {
  if (!placeAllowed(s, st)) return false;
  return st.when ? st.when(s) : true;
}

export function fireStorylet(s: GameState, st: Storylet, castIn: Record<string, string>, r: Rng): void {
  s.lastFired[st.id] = s.meta.day;
  const cast = { ...castIn };
  if (st.onFire) applyEffects(s, st.onFire, { r, cast });
  const title = renderTemplate(st.title, s, cast);
  const text = renderTemplate(st.text, s, cast);
  const refs = Object.values(cast);
  if (st.choices.length === 0) {
    log(s, 'news', `${title}. ${text}`, { tags: ['storylet', st.id], refs });
    applyEffects(s, st.effects ?? [], { r, cast: { ...cast } });
    return;
  }
  const p: PendingDecision = {
    id: newId(s, 'decision'),
    storyletId: st.id,
    cast,
    title,
    text,
    firedDay: s.meta.day,
    expiresDay: s.meta.day + (st.expiresInDays ?? DEFAULT_EXPIRY_DAYS),
    interrupt: st.interrupt ?? true,
  };
  s.pending.push(p);
  log(s, 'decision', title, { tags: ['storylet', st.id], refs: [p.id, ...refs] });
}

export function rollStorylets(s: GameState, r: Rng, library: readonly Storylet[]): void {
  if (s.pending.length >= MAX_OPEN_DECISIONS) return;
  if (!r.chance(STORYLET_DAILY_CHANCE)) return;
  const eligible = library.filter((st) => isEligible(s, st));
  for (let attempt = 0; attempt < 3 && eligible.length > 0; attempt++) {
    const st = r.weighted(eligible, (x) => (x.weight ? x.weight(s) : 1));
    if (!st) return;
    const cast = castRoles(s, st, r);
    if (cast) return fireStorylet(s, st, cast, r);
    eligible.splice(eligible.indexOf(st), 1);
  }
}

export function choiceCost(s: GameState, ch: Choice): { ap: number; pc: number } {
  const ap = ch.cost?.ap ?? 0;
  const surcharge = s.stats.politicalCapital < 0 && ap > 0 ? 1 : 0;
  return { ap: ap + surcharge, pc: ch.cost?.pc ?? 0 };
}

export type Result = { ok: true } | { ok: false; reason: string };

export function resolveChoice(
  s: GameState,
  pendingId: string,
  choiceIndex: number,
  r: Rng,
  library: readonly Storylet[],
): Result {
  const p = s.pending.find((x) => x.id === pendingId);
  if (!p) return { ok: false, reason: 'That decision is no longer open.' };
  const st = findStorylet(library, p.storyletId);
  if (!st) return { ok: false, reason: `Unknown storylet ${p.storyletId}.` };
  const ch = st.choices[choiceIndex];
  if (!ch) return { ok: false, reason: 'No such option.' };
  if (ch.requires && !ch.requires(s, p.cast)) return { ok: false, reason: 'That option is not open to you.' };
  const cost = choiceCost(s, ch);
  if (s.stats.ap < cost.ap) return { ok: false, reason: 'Not enough time left this week.' };
  if (s.stats.politicalCapital - cost.pc < PC_FLOOR) return { ok: false, reason: 'Not enough political capital.' };
  applyChoice(s, p, ch, r, cost);
  return { ok: true };
}

function applyChoice(s: GameState, p: PendingDecision, ch: Choice, r: Rng, cost: { ap: number; pc: number }): void {
  s.pending = s.pending.filter((x) => x.id !== p.id);
  s.stats.ap -= cost.ap;
  s.stats.politicalCapital -= cost.pc;
  const cast = { ...p.cast };
  applyEffects(s, ch.effects, { r, cast });
  const text = ch.outcome ? renderTemplate(ch.outcome, s, cast) : `${p.title}: ${renderTemplate(ch.label, s, cast)}.`;
  log(s, 'choice', text, { tags: ['choice', p.storyletId], refs: Object.values(cast) });
}

export function expirePending(s: GameState, r: Rng, library: readonly Storylet[]): void {
  for (const p of [...s.pending]) {
    if (p.expiresDay > s.meta.day) continue;
    const st = findStorylet(library, p.storyletId);
    const ch = st?.choices[st.defaultChoice ?? st.choices.length - 1];
    if (!ch) {
      s.pending = s.pending.filter((x) => x.id !== p.id);
      continue;
    }
    applyChoice(s, p, ch, r, { ap: 0, pc: 0 });
  }
}
