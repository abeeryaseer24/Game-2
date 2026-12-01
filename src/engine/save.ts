/**
 * Versioned save format. A save is a JSON envelope around GameState;
 * migrations upgrade older envelopes one version at a time.
 */
import type { GameState } from './types';

export const SAVE_VERSION = 1;
export const SAVE_FORMAT = 'mandate-save';

export interface SaveEnvelope {
  format: typeof SAVE_FORMAT;
  version: number;
  savedAt: string;
  state: GameState;
}

export class SaveError extends Error {
  override name = 'SaveError';
}

type Migration = (env: { version: number; state: Record<string, unknown> }) => void;

/** MIGRATIONS[v] upgrades a version-v save to v+1. */
export const MIGRATIONS: Record<number, Migration> = {
  // v0 saves (pre-release) had no promise list.
  0: (env) => {
    env.state.promises ??= [];
  },
};

export function serialize(s: GameState): string {
  const env: SaveEnvelope = { format: SAVE_FORMAT, version: SAVE_VERSION, savedAt: s.meta.date, state: s };
  return JSON.stringify(env);
}

function isObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

export function deserialize(text: string): GameState {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SaveError('This file is not a save: it is not valid JSON.');
  }
  if (!isObject(raw) || raw.format !== SAVE_FORMAT) throw new SaveError('This file is not a Mandate save.');
  if (typeof raw.version !== 'number' || !Number.isInteger(raw.version) || raw.version < 0) {
    throw new SaveError('This save has no readable version number.');
  }
  if (raw.version > SAVE_VERSION) {
    throw new SaveError(`This save comes from a newer version of the game (v${raw.version}); this build reads up to v${SAVE_VERSION}.`);
  }
  if (!isObject(raw.state) || !isObject(raw.state.meta) || !isObject(raw.state.stats)) {
    throw new SaveError('This save is damaged: the game state is missing.');
  }
  const env = { version: raw.version, state: raw.state };
  while (env.version < SAVE_VERSION) {
    const m = MIGRATIONS[env.version];
    if (!m) throw new SaveError(`No upgrade path from save version ${env.version}.`);
    m(env);
    env.version += 1;
  }
  (env.state.meta as Record<string, unknown>).version = SAVE_VERSION;
  return env.state as unknown as GameState;
}
