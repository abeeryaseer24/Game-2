/**
 * Voters are not one number. Issues rise and fall in salience with the
 * economy, crises and what the parties choose to talk about; each bloc reads
 * them through its own priorities and its own idea of which party to trust.
 * The result is a swing inside every bloc, which lands unevenly across the
 * states because the states are made of different people.
 *
 * Sign convention: every mood, record and owner points toward the more
 * right-wing of the two big parties, like a seat's lean.
 */
import { log } from './log';
import { mateBlocSwing } from './trail';
import { clamp } from './memory';
import { getPack, type BlocDef, type CountryPack, type IssueDef } from './pack';
import type { Electorate, ElectoralUnit, GameState } from './types';

export const ELECTORATE = {
  /** Points of swing inside a bloc when every issue it cares about breaks one way. */
  moodScale: 8,
  moodPull: 0.3,
  salienceDecay: 0.15,
  favourDecay: 0.75,
  recordDecay: 0.97,
  /** How much of the national bloc swing reaches the national vote (the rest is already in approval). */
  nationalWeight: 0.5,
} as const;

export function initElectorate(pack: CountryPack): Electorate | null {
  if (!pack.issues?.length || !pack.blocs?.length) return null;
  return {
    salience: Object.fromEntries(pack.issues.map((i) => [i.id, i.baseline])),
    record: Object.fromEntries(pack.issues.map((i) => [i.id, 0])),
    mood: Object.fromEntries(pack.blocs.map((b) => [b.id, 0])),
    favour: Object.fromEntries(pack.blocs.map((b) => [b.id, 0])),
  };
}

const issuesOf = (s: GameState): IssueDef[] => getPack(s.meta.countryId).issues ?? [];
const blocsOf = (s: GameState): BlocDef[] => getPack(s.meta.countryId).blocs ?? [];

/** +1 when the right party governs, −1 when the left does. */
function incumbentSign(s: GameState): number {
  const ps = Object.values(s.parties).sort((a, b) => b.ideology - a.ideology);
  const gov = ps.find((p) => p.inGovernment);
  return gov ? (gov.id === ps[0]!.id ? 1 : -1) : 0;
}

function rightParty(s: GameState): string {
  return Object.values(s.parties).sort((a, b) => b.ideology - a.ideology)[0]!.id;
}

/** Heat of open scandals touching a party, 0–1. */
function corruption(s: GameState, partyId: string): number {
  let heat = 0;
  for (const sc of Object.values(s.scandals)) {
    if (sc.stage === 'resolved') continue;
    const subj = s.characters[sc.subjectId];
    if (subj?.partyId === partyId) heat += sc.heat * sc.severity * (sc.subjectId === s.meta.playerId || subj.post ? 1 : 0.4);
  }
  return clamp(0, 1, heat / 150);
}

/**
 * What has happened lately on each issue, toward the right party: the
 * economy under whoever governs, laws passed, wars, scandals. Bloc-specific
 * trust is added on top.
 */
export function issueDynamics(s: GameState): Record<string, number> {
  const e = s.economy;
  const inc = incumbentSign(s);
  const rec = s.electorate?.record ?? {};
  const [right, left] = (() => {
    const ps = Object.values(s.parties).sort((a, b) => b.ideology - a.ideology);
    return [ps[0]!.id, ps[1]!.id];
  })();
  const wars = Object.values(s.nations).filter((n) => n.atWar).length;
  const out: Record<string, number> = {};
  for (const i of issuesOf(s)) {
    let d = rec[i.id] ?? 0;
    if (i.id === 'economy') d += inc * clamp(-0.6, 0.6, 0.2 * (e.gdpGrowth - e.trendGrowth) - 0.25 * (e.unemployment - e.naturalUnemployment));
    if (i.id === 'prices') d += inc * clamp(-0.7, 0.4, -0.2 * (e.inflation - e.targetInflation));
    if (i.id === 'foreign') d += inc * -0.15 * Math.min(3, wars);
    if (i.id === 'democracy') d += corruption(s, left) - corruption(s, right) + (s.regime.type !== 'democracy' ? -inc * 0.5 : 0);
    out[i.id] = clamp(-1, 1, d);
  }
  return out;
}

/** Trust toward the right party on each issue, as one bloc sees it. */
function blocTrust(s: GameState, b: BlocDef, dyn: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const i of issuesOf(s)) out[i.id] = clamp(-1, 1, (b.owner?.[i.id] ?? i.owner) + (dyn[i.id] ?? 0));
  return out;
}

function weighted(s: GameState, b: BlocDef, salience: Record<string, number>, trust: Record<string, number>): number {
  let num = 0;
  let den = 0;
  for (const i of issuesOf(s)) {
    const w = (salience[i.id] ?? i.baseline) * (b.care[i.id] ?? 1);
    num += w * (trust[i.id] ?? 0);
    den += w;
  }
  return den > 0 ? num / den : 0;
}

/**
 * Where each bloc's mood is heading: the change in how its issues break,
 * against an ordinary year with nothing happening.
 */
export function moodTargets(s: GameState): Record<string, number> {
  const dyn = issueDynamics(s);
  const sal = s.electorate?.salience ?? {};
  const base = Object.fromEntries(issuesOf(s).map((i) => [i.id, i.baseline]));
  const out: Record<string, number> = {};
  for (const b of blocsOf(s)) {
    const now = weighted(s, b, sal, blocTrust(s, b, dyn));
    const normal = weighted(s, b, base, blocTrust(s, b, {}));
    out[b.id] = clamp(-10, 10, ELECTORATE.moodScale * (now - normal));
  }
  return out;
}

/** Total swing inside a bloc toward the right party, in points. */
export function blocSwing(s: GameState, blocId: string): number {
  const el = s.electorate;
  if (!el) return 0;
  return (el.mood[blocId] ?? 0) + (el.favour[blocId] ?? 0) + mateBlocSwing(s, blocId);
}

function shareIn(b: BlocDef, state: string): number {
  return b.states[state] ?? b.share;
}

/** The blocs' contribution to the national two-party share for the right party. */
export function nationalBlocSwing(s: GameState): number {
  if (!s.electorate) return 0;
  let x = 0;
  for (const b of blocsOf(s)) x += b.share * blocSwing(s, b.id);
  return ELECTORATE.nationalWeight * x;
}

/** How much more (or less) a unit swings than the nation, because of who lives there. */
export function unitBlocSwing(s: GameState, unit: ElectoralUnit): number {
  if (!s.electorate) return 0;
  let x = 0;
  for (const b of blocsOf(s)) x += (shareIn(b, unit.state) - b.share) * blocSwing(s, b.id);
  return x;
}

/** Each bloc's two-party share for the right party, given a national figure. */
export function blocCrosstabs(s: GameState, nationalRight: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const b of blocsOf(s)) out[b.id] = clamp(3, 97, b.baseRight + (nationalRight - 50) + blocSwing(s, b.id));
  return out;
}

/** Issues ranked by salience, with whom the country trusts on each. */
export function issueTable(s: GameState): { id: string; label: string; salience: number; trust: number }[] {
  const dyn = issueDynamics(s);
  return issuesOf(s)
    .map((i) => ({ id: i.id, label: i.label, salience: s.electorate?.salience[i.id] ?? i.baseline, trust: clamp(-1, 1, i.owner + (dyn[i.id] ?? 0)) }))
    .sort((a, b) => b.salience - a.salience);
}

export function bumpSalience(s: GameState, issue: string, by: number): void {
  const el = s.electorate;
  if (!el || el.salience[issue] === undefined) return;
  el.salience[issue] = clamp(5, 100, (el.salience[issue] ?? 0) + by);
}

/** Toward the right party: +1 if `partyId` is the right party, −1 otherwise. */
function toward(s: GameState, partyId: string): number {
  return partyId === rightParty(s) ? 1 : -1;
}

/** A quiet monthly shift in a party's record on an issue, without making it news. */
export function nudgeRecord(s: GameState, issue: string, partyId: string, v: number): void {
  const el = s.electorate;
  if (!el || el.record[issue] === undefined) return;
  el.record[issue] = clamp(-1, 1, (el.record[issue] ?? 0) + toward(s, partyId) * v);
}

/** Goodwill for a party with a bloc, in points. */
export function addFavour(s: GameState, partyId: string, blocId: string, points: number): void {
  const el = s.electorate;
  if (!el || el.favour[blocId] === undefined) return;
  el.favour[blocId] = clamp(-6, 6, (el.favour[blocId] ?? 0) + toward(s, partyId) * points);
}

/** A law or order lands: its sponsor gets credit on its issues and with its blocs, and the issues rise. */
export function creditParty(s: GameState, partyId: string, issues: Record<string, number> | undefined, blocs: Record<string, number> | undefined): void {
  const el = s.electorate;
  if (!el) return;
  for (const [id, v] of Object.entries(issues ?? {})) {
    if (el.record[id] === undefined) continue;
    el.record[id] = clamp(-1, 1, (el.record[id] ?? 0) + toward(s, partyId) * v);
    bumpSalience(s, id, 6);
  }
  for (const [id, v] of Object.entries(blocs ?? {})) addFavour(s, partyId, id, v);
}

/** Monthly: salience follows the economy and fades back to normal; records and favours fade; moods move. */
export function tickElectorateMonthly(s: GameState): void {
  const el = s.electorate;
  if (!el) return;
  const pack = getPack(s.meta.countryId);
  const e = s.economy;
  for (const i of issuesOf(s)) {
    let target = i.baseline;
    if (i.id === 'economy') target += 8 * Math.max(0, e.unemployment - e.naturalUnemployment) + 6 * Math.max(0, e.trendGrowth - e.gdpGrowth);
    if (i.id === 'prices') target += 10 * (e.inflation - e.targetInflation);
    if (i.id === 'foreign') target += 15 * Object.values(s.nations).filter((n) => n.atWar).length;
    const cur = el.salience[i.id] ?? i.baseline;
    el.salience[i.id] = clamp(5, 100, cur + ELECTORATE.salienceDecay * (target - cur));
    el.record[i.id] = (el.record[i.id] ?? 0) * ELECTORATE.recordDecay;
  }
  // Crises in progress keep their issue in the news.
  for (const c of Object.values(s.crises)) {
    const issue = c.outcome === null ? pack.crisisIssues?.[c.kind] : undefined;
    if (issue) bumpSalience(s, issue, 4 * c.severity);
  }
  const targets = moodTargets(s);
  for (const b of blocsOf(s)) {
    const cur = el.mood[b.id] ?? 0;
    el.mood[b.id] = Math.round((cur + ELECTORATE.moodPull * ((targets[b.id] ?? 0) - cur)) * 100) / 100;
    el.favour[b.id] = Math.round((el.favour[b.id] ?? 0) * ELECTORATE.favourDecay * 100) / 100;
  }
}

/** A crisis opening puts its issue on the front page. */
export function crisisOpened(s: GameState, kind: string, severity: number): void {
  const issue = getPack(s.meta.countryId).crisisIssues?.[kind];
  if (issue) bumpSalience(s, issue, 10 * severity);
}

/** The player makes the campaign about one issue. */
export function setAgenda(s: GameState, issueId: string): void {
  bumpSalience(s, issueId, 10);
  const label = issuesOf(s).find((i) => i.id === issueId)?.label ?? issueId;
  log(s, 'campaign', `You spend the week making it about ${label.toLowerCase()}: speeches, ads, a town hall.`, { tags: ['campaign', 'agenda'] });
}
