/**
 * The states: a governor in each, of either party, who signs their own laws,
 * sues the federal government over executive orders, asks for disaster aid
 * and complains when it does not come. The President can federalise a
 * state's National Guard, at a price with a governor of the other party.
 */
import { closeCrisis, nudgeResponse } from './crises';
import { addStat } from './effects';
import { bumpSalience } from './electorate';
import { effortFor } from './elections';
import { newId } from './ids';
import { bump, L } from './legacy';
import { log } from './log';
import { clamp } from './memory';
import { getPack, type CountryPack } from './pack';
import type { Rng } from './rng';
import type { GameState, Governor } from './types';

const HAZARDS = new Set(['hurricane', 'wildfire', 'flood', 'tornado', 'heat', 'grid', 'earthquake']);
const PRESIDENTIAL_YEAR_STATES = new Set(['NC', 'WA', 'MO', 'IN', 'MT', 'ND', 'UT', 'VT', 'NH', 'DE', 'WV']);
const BORDER_STATES = new Set(['TX', 'AZ', 'NM', 'CA']);

const rightOf = (s: { parties: GameState['parties'] }) => Object.values(s.parties).sort((a, b) => b.ideology - a.ideology)[0]!.id;
const leftOf = (s: { parties: GameState['parties'] }) => Object.values(s.parties).sort((a, b) => b.ideology - a.ideology)[1]!.id;

export function initGovernors(s: GameState, pack: CountryPack, r: Rng, name: () => string): Record<string, Governor> {
  const out: Record<string, Governor> = {};
  for (const u of pack.units) {
    if (u.id !== u.state || u.senateClasses.length === 0) continue;
    // Governors run ahead of their states' presidential lean: about 27 to 23 today.
    const party = u.lean - 3 + r.normal(0, 6) >= 0 ? rightOf(s) : leftOf(s);
    out[u.state] = { state: u.state, name: name(), party, relation: party === s.meta.playerPartyId ? 0.3 : -0.2, since: 0 };
  }
  return out;
}

export function stateName(s: GameState, state: string): string {
  return getPack(s.meta.countryId).units.find((u) => u.id === state)?.name ?? state;
}

/** Governors' races at a general election, decided by the state's vote. */
export function electGovernors(s: GameState, r: Rng, kind: 'presidential' | 'midterm', shareRight: (state: string) => number | undefined): void {
  const right = rightOf(s);
  const left = leftOf(s);
  const pack = getPack(s.meta.countryId);
  const flips: string[] = [];
  for (const g of Object.values(s.governors ?? {})) {
    const up = kind === 'midterm' ? !PRESIDENTIAL_YEAR_STATES.has(g.state) : PRESIDENTIAL_YEAR_STATES.has(g.state);
    if (!up) continue;
    const base = shareRight(g.state) ?? 50;
    const incumbency = r.chance(0.7) ? (g.party === right ? 2 : -2) : 0;
    const winner = base + incumbency + r.normal(0, 4) >= 50 ? right : left;
    if (winner !== g.party) {
      g.party = winner;
      g.name = `${r.pick(pack.names.first)} ${r.pick(pack.names.last)}`;
      g.relation = winner === s.meta.playerPartyId ? 0.3 : -0.2;
      g.since = s.meta.day;
      flips.push(g.state);
    }
  }
  if (flips.length) log(s, 'election', `Governorships change hands in ${flips.map((x) => stateName(s, x)).join(', ')}.`, { tags: ['election', 'governors'] });
}

/** A disaster: the governor asks Washington for help. */
export function requestAid(s: GameState, kind: string, crisisId: string, r: Rng): void {
  if (!HAZARDS.has(kind) || !s.governors || s.meta.role !== 'head') return;
  const pack = getPack(s.meta.countryId);
  const candidates = (pack.hazardStates?.[kind] ?? Object.keys(s.governors)).filter((x) => s.governors[x]);
  if (!candidates.length) return;
  const state = r.pick(candidates);
  const g = s.governors[state]!;
  s.aidRequests.push({ id: newId(s, 'aid'), state, crisisId, day: s.meta.day, status: 'open' });
  log(s, 'states', `Governor ${g.name} asks for a federal disaster declaration for ${stateName(s, state)}.`, { tags: ['states', 'aid'] });
}

export function grantAid(s: GameState, id: string): string | null {
  const a = s.aidRequests.find((x) => x.id === id && x.status === 'open');
  if (!a) return 'That request is closed.';
  a.status = 'granted';
  const g = s.governors[a.state];
  addStat(s, 'treasury', -8);
  if (s.crises[a.crisisId]?.outcome === null) nudgeResponse(s, a.crisisId, 0.2);
  if (g) g.relation = clamp(-1, 1, g.relation + 0.5);
  const e = effortFor(s.campaign, a.state);
  e.offices[s.meta.playerPartyId] = (e.offices[s.meta.playerPartyId] ?? 0) + 1;
  addStat(s, 'approval', 0.5);
  log(s, 'states', `You approve $8bn of federal disaster aid for ${stateName(s, a.state)}.${g && g.party !== s.meta.playerPartyId ? ` Governor ${g.name} thanks you, through gritted teeth.` : ''}`, { tags: ['states', 'aid'] });
  return null;
}

/** Federalising a state's Guard: helps with disasters and the border, costs with the other party's governors. */
export function deployGuard(s: GameState, state: string, r: Rng): void {
  const g = s.governors[state];
  for (const c of Object.values(s.crises)) if (c.outcome === null && HAZARDS.has(c.kind)) nudgeResponse(s, c.id, 0.1);
  if (BORDER_STATES.has(state)) s.defense.border = clamp(0, 100, s.defense.border + 4);
  addStat(s, 'stability', 1.5);
  if (g && g.party !== s.meta.playerPartyId) {
    g.relation = clamp(-1, 1, g.relation - 0.5);
    addStat(s, 'approval', -0.5);
    if (r.chance(0.5)) log(s, 'states', `Governor ${g.name} sues to stop you federalising the ${stateName(s, state)} National Guard.`, { tags: ['states', 'guard', 'lawsuit'] });
  }
  log(s, 'states', `The ${stateName(s, state)} National Guard is placed under federal command.`, { tags: ['states', 'guard'] });
}

/** Monthly: state laws, lawsuits against executive orders, aid that never came. */
export function tickGovernorsMonthly(s: GameState, r: Rng): void {
  if (!s.governors || !Object.keys(s.governors).length) return;
  const pack = getPack(s.meta.countryId);
  const right = rightOf(s);
  for (const g of Object.values(s.governors)) {
    const base = g.party === s.meta.playerPartyId ? 0.3 : -0.2;
    g.relation = clamp(-1, 1, g.relation + 0.1 * (base - g.relation));
  }
  // A governor signs something the national press notices.
  if (pack.stateLaws && r.chance(0.35)) {
    const g = r.pick(Object.values(s.governors));
    const law = r.pick(g.party === right ? pack.stateLaws.right : pack.stateLaws.left);
    bumpSalience(s, law.issue, 3);
    log(s, 'states', `Governor ${g.name} of ${stateName(s, g.state)} signs ${law.text}.`, { tags: ['states', 'law'] });
  }
  // The other side's governors sue over sweeping executive orders.
  if (s.meta.role === 'head') {
    for (const [id, day] of Object.entries(s.orders)) {
      if (s.meta.day - day > 150 || s.flags[`order:sued:${id}`]) continue;
      const def = pack.orders.find((o) => o.id === id);
      if (!def || Math.abs(def.ideology) < 0.4 || !r.chance(0.3)) continue;
      const suing = Object.values(s.governors).filter((g) => g.party !== s.meta.playerPartyId);
      if (suing.length < 5) continue;
      s.flags[`order:sued:${id}`] = true;
      if (!s.flags[`order:struck:${id}`] && r.chance((s.regime.judicialIndependence / 100) * 0.4)) {
        s.flags[`order:struck:${id}`] = true;
        bump(s, L.orders, -def.significance * 3);
        addStat(s, 'approval', -1);
        log(s, 'states', `${suing.length} states sue over your executive order (${def.title}), and a federal judge blocks it nationwide.`, { tags: ['states', 'lawsuit', 'struck'] });
      } else {
        log(s, 'states', `${suing.length} states sue over your executive order (${def.title}). The order stands for now.`, { tags: ['states', 'lawsuit'] });
      }
    }
  }
  // Aid requests left unanswered for two weeks become a story.
  for (const a of s.aidRequests) {
    if (a.status !== 'open') continue;
    const done = s.crises[a.crisisId]?.outcome !== null;
    if (s.meta.day - a.day > 14 || done) {
      a.status = 'refused';
      const g = s.governors[a.state];
      if (g) g.relation = clamp(-1, 1, g.relation - 0.4);
      addStat(s, 'approval', -1);
      log(s, 'states', `Governor ${g?.name ?? ''} says Washington abandoned ${stateName(s, a.state)}. The footage of the flooded streets runs for days.`, { tags: ['states', 'aid', 'refused'] });
    }
  }
  if (s.aidRequests.length > 30) s.aidRequests.splice(0, s.aidRequests.length - 30);
  void closeCrisis;
}
