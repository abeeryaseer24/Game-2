/**
 * Power bases, regime type, coups and revolutions.
 * Spec: docs/design/addendum-1-power-money-names.md §3.
 */
import { addStat } from './effects';
import { log } from './log';
import { clamp } from './memory';
import { getPack } from './pack';
import type { Rng } from './rng';
import type { GameState, PowerBases, Regime, RegimeType } from './types';

export const DEFAULT_POWER_BASES: PowerBases = { army: 60, police: 60, elites: 50, street: 20, foreign: 60 };

export function defaultRegime(day = 0, pressFreedom = 80, judicialIndependence = 80): Regime {
  return { type: 'democracy', since: day, pressFreedom, judicialIndependence, electionsSuspended: false };
}

export const AUTHORITARIAN_PENALTY: Record<RegimeType, number> = {
  democracy: 0,
  revolutionary: 15,
  emergency: 20,
  junta: 35,
  dictatorship: 40,
};

/** Under a dictatorship the party can no longer remove you. */
export function partyRulesSuspended(s: GameState): boolean {
  return s.regime.type === 'dictatorship';
}

/** Term limits only count while the constitution does. */
export function termLimitsApply(s: GameState): boolean {
  return s.regime.type === 'democracy' || s.regime.type === 'emergency';
}

export function setRegime(s: GameState, type: RegimeType): void {
  if (s.regime.type === type) return;
  const words: Record<RegimeType, string> = {
    democracy: 'Constitutional rule is restored.',
    emergency: 'A state of emergency is declared.',
    dictatorship: 'The constitution is suspended. Power now rests with one person.',
    junta: 'The military has taken control of the government.',
    revolutionary: 'A provisional revolutionary government takes power.',
  };
  s.regime.type = type;
  s.regime.since = s.meta.day;
  if (type === 'emergency' || type === 'dictatorship') s.flags['legacy:emergency'] = true;
  if (type === 'democracy') s.regime.electionsSuspended = false;
  if (type === 'junta' || type === 'dictatorship') s.regime.electionsSuspended = true;
  log(s, 'regime', words[type], { tags: ['regime', type] });
}

const isHead = (s: GameState) => s.meta.role === 'head';

function drift(s: GameState): void {
  const b = s.powerBases;
  const head = isHead(s);
  const authoritarian = AUTHORITARIAN_PENALTY[s.regime.type];
  const toward = (key: keyof PowerBases, target: number) => {
    b[key] = clamp(0, 100, b[key] + 0.1 * (target - b[key]));
  };
  toward('army', (head ? 55 : 40) + (s.stats.stability - 50) * 0.3);
  toward('police', head ? 60 : 35);
  toward('foreign', 70 - authoritarian);
  toward('street', head ? 30 : 20 + authoritarian / 2);
}

/** Monthly. Returns a run-ending reason when the player falls. */
export function tickRegimeMonthly(s: GameState, r: Rng): string | null {
  drift(s);
  const b = s.powerBases;
  const unstable = s.regime.type !== 'democracy' || s.stats.stability < 30;

  if (isHead(s)) {
    if (unstable && r.chance(Math.max(0, (50 - b.army) / 100) * 0.15)) {
      setRegime(s, 'junta');
      log(s, 'regime', 'Before dawn, troops take the broadcasting centre. You are told your services are no longer required.', { tags: ['regime', 'coup'] });
      return 'deposed';
    }
    if (s.regime.type === 'dictatorship') {
      const p = Math.max(0, (40 - s.stats.stability) / 100) * 0.1 * (1 + (100 - b.police) / 100);
      if (r.chance(p)) {
        log(s, 'regime', 'The crowds reach the palace gates and the guards step aside.', { tags: ['regime', 'revolution'] });
        return 'overthrown';
      }
    }
    return null;
  }

  // In opposition the army may still move against the government.
  if (s.regime.type !== 'junta' && unstable && r.chance(Math.max(0, (40 - s.stats.stability) / 100) * 0.1)) {
    s.flags['junta:previousGov'] = Object.values(s.parties).find((p) => p.inGovernment)?.id ?? '';
    setRegime(s, 'junta');
    for (const p of Object.values(s.parties)) p.inGovernment = false;
    s.regime.pressFreedom = clamp(0, 100, s.regime.pressFreedom - 30);
    log(s, 'regime', 'The army has removed the government. Every party, yours included, is ordered to stand down.', { tags: ['regime', 'coup'] });
  }
  return null;
}

export type UprisingOutcome = 'success' | 'crushed' | 'exiled';

export function uprisingChance(s: GameState): number {
  const b = s.powerBases;
  const raw = (0.5 * b.street + 0.4 * b.army + 0.1 * b.elites + 0.3 * (100 - s.stats.stability) - 0.3 * b.police) / 100;
  return clamp(0.03, 0.9, raw);
}

export function resolveUprising(s: GameState, r: Rng): UprisingOutcome {
  const pack = getPack(s.meta.countryId);
  const me = s.characters[s.meta.playerId]!;
  if (r.chance(uprisingChance(s))) {
    for (const c of Object.values(s.characters)) {
      if (c.post === pack.offices.head && c.id !== me.id) {
        c.status = 'detained';
        c.post = null;
      }
    }
    for (const p of Object.values(s.parties)) p.inGovernment = p.id === s.meta.playerPartyId;
    s.meta.role = 'head';
    me.post = pack.offices.head;
    me.title = pack.offices.head;
    setRegime(s, 'revolutionary');
    s.regime.electionsSuspended = true;
    s.powerBases.foreign = clamp(0, 100, s.powerBases.foreign - 20);
    addStat(s, 'leadershipSecurity', 30);
    log(s, 'regime', `By the third night the government has fled. ${me.name} speaks to the nation from the steps of the Capitol.`, {
      tags: ['regime', 'revolution', 'success'],
    });
    return 'success';
  }
  for (const f of Object.values(s.factions)) if (f.partyId === s.meta.playerPartyId) f.mood = clamp(-1, 1, f.mood - 0.5);
  if (r.chance(0.5)) {
    me.status = 'detained';
    log(s, 'regime', 'The uprising is broken by morning. You are arrested in a safe house that was not safe.', { tags: ['regime', 'revolution', 'crushed'] });
    return 'crushed';
  }
  me.status = 'exiled';
  log(s, 'regime', 'The uprising fails. You cross the border on a borrowed passport, in the clothes you stood up in.', {
    tags: ['regime', 'revolution', 'exiled'],
  });
  return 'exiled';
}
