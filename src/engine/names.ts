/**
 * Display-name overrides from a player's private name file: { "id": "Name" }.
 * Changes names only. Ids, traits and logic are untouched, and the engine
 * neither knows nor cares who the names refer to.
 */
import type { GameState } from './types';

export type NameFile = Record<string, string>;

export interface NameOverrideResult {
  state: GameState;
  applied: string[];
  unknown: string[];
}

export function parseNameFile(text: string): NameFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('The name file is not valid JSON.');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error('The name file must be an object of { "id": "Name" }.');
  const out: NameFile = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'string' && v.trim()) out[k] = v.trim().slice(0, 80);
  }
  return out;
}

export function applyNameOverrides(state: GameState, names: NameFile): NameOverrideResult {
  const s = structuredClone(state);
  const applied: string[] = [];
  const unknown: string[] = [];
  for (const [id, name] of Object.entries(names)) {
    const target = s.characters[id] ?? s.companies[id] ?? s.outlets[id] ?? s.parties[id];
    if (!target) {
      unknown.push(id);
      continue;
    }
    target.name = name;
    applied.push(id);
  }
  return { state: s, applied, unknown };
}
