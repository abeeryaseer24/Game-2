/**
 * The verdict of history. Points accumulate while the player governs (laws,
 * the economy against trend, crises, wars, time served) and are docked for
 * scandals, dark deeds and the slide from democracy.
 */
import type { GameState } from './types';

export const L = {
  headDays: 'legacy:headDays',
  oppDays: 'legacy:oppDays',
  months: 'legacy:months',
  growth: 'legacy:growth',
  unemp: 'legacy:unemp',
  infl: 'legacy:infl',
  laws: 'legacy:laws',
  orders: 'legacy:orders',
  crises: 'legacy:crises',
  wars: 'legacy:wars',
  emergency: 'legacy:emergency',
  emergencyDays: 'legacy:emergencyDays',
} as const;

export function bump(s: GameState, key: string, by: number): void {
  const v = s.flags[key];
  s.flags[key] = (typeof v === 'number' ? v : 0) + by;
}

const num = (s: GameState, key: string) => (typeof s.flags[key] === 'number' ? (s.flags[key] as number) : 0);

/** Daily bookkeeping, called by the pipeline. */
export function recordDay(s: GameState, firstOfMonth: boolean): void {
  if (s.meta.role !== 'head') {
    bump(s, L.oppDays, 1);
    return;
  }
  bump(s, L.headDays, 1);
  if (!firstOfMonth) return;
  const e = s.economy;
  bump(s, L.months, 1);
  bump(s, L.growth, e.gdpGrowth - e.trendGrowth);
  bump(s, L.unemp, e.unemployment - e.naturalUnemployment);
  bump(s, L.infl, Math.abs(e.inflation - e.targetInflation));
}

const DARK = new Set(['arrest', 'crackdown', 'sedition', 'courtPurge', 'purge', 'surveillance', 'pressIntimidation', 'coverup', 'abuseOfOffice', 'donation']);

export interface LegacyPart {
  label: string;
  points: number;
}

export interface Legacy {
  score: number;
  grade: string;
  headline: string;
  parts: LegacyPart[];
  verdict: string[];
  yearsInPower: number;
}

const ENDING_POINTS: Record<string, number> = {
  removedByParty: -10,
  lostReelection: -5,
  deposed: -15,
  overthrown: -25,
  crushed: -10,
  exiled: -10,
  lostPrimary: -5,
  lostGeneral: -5,
  removedFromOffice: -35,
  removed25th: -20,
  resigned: -15,
  stoodAside: -10,
};

export function computeLegacy(s: GameState): Legacy {
  const me = s.meta.playerId;
  const months = num(s, L.months);
  const years = num(s, L.headDays) / 365;
  const weight = Math.min(1, months / 48);
  const parts: LegacyPart[] = [];
  const add = (label: string, points: number) => {
    if (Math.abs(points) >= 0.5) parts.push({ label, points: Math.round(points) });
  };

  add('Laws passed', num(s, L.laws));
  add('Executive orders that stood', num(s, L.orders));
  if (months > 0) {
    const g = num(s, L.growth) / months;
    const u = num(s, L.unemp) / months;
    const i = num(s, L.infl) / months;
    add('The economy', (g * 12 - u * 6 - i * 5) * weight);
  }
  add('Crises', num(s, L.crises));
  add('Wars started', -8 * num(s, L.wars));
  add('Years in power', years * 10);
  add('Years leading the opposition', (num(s, L.oppDays) / 365) * 4);

  const mine = Object.values(s.scandals).filter((x) => x.subjectId === me);
  add('Convictions and charges', -20 * mine.filter((x) => x.outcome === 'charged').length);
  add('Scandals', -3 * mine.filter((x) => x.outcome !== 'fizzled').length);

  const dark = Object.values(s.facts).filter((f) => f.implicates.includes(me) && DARK.has(f.kind));
  add('What came out', -6 * dark.filter((f) => f.public).length);
  add('What stayed buried', -1 * dark.filter((f) => !f.public).length);

  if (s.flags[L.emergency]) {
    // Short emergencies, lifted on time, are forgiven more than long ones.
    const days = num(s, L.emergencyDays);
    add('Rule by emergency', -Math.min(30, 3 + days / 20));
  }
  if (s.flags['legacy:restored']) add('Gave power back', 12);
  if (s.regime.electionsSuspended && s.regime.type !== 'democracy') add('Elections suspended', -20);
  if (s.meta.role === 'head') add('Standing at the end', (s.stats.approval - 50) * 0.5);
  if (s.meta.ended) add('How it ended', ENDING_POINTS[s.meta.ended.reason] ?? 0);

  const score = parts.reduce((a, p) => a + p.points, 0);
  const tyrant = s.regime.type === 'dictatorship';
  const grade = tyrant ? 'T' : score >= 300 ? 'A+' : score >= 230 ? 'A' : score >= 150 ? 'B' : score >= 80 ? 'C' : score >= 25 ? 'D' : 'F';
  const name = s.characters[me]?.name ?? 'The leader';

  const HEADLINES: Record<string, string> = {
    'A+': `${name} among the greats`,
    A: `${name}: a presidency that mattered`,
    B: `${name}: more right than wrong`,
    C: `${name}: a footnote with a few good pages`,
    D: `${name}: the years that slipped away`,
    F: `${name}: a cautionary tale`,
    T: `${name}: the republic, interrupted`,
  };

  const sorted = [...parts].sort((a, b) => b.points - a.points);
  const best = sorted.filter((p) => p.points > 0).slice(0, 2);
  const worst = sorted.filter((p) => p.points < 0).slice(-2).reverse();
  const verdict: string[] = [];
  if (years < 0.1) {
    verdict.push(`${name} never held the highest office. History records a leader of the opposition, and judges what they did with that.`);
  } else {
    verdict.push(`${name} governed for ${years < 1.5 ? 'little more than a year' : `${Math.round(years)} years`}.`);
  }
  if (best.length) verdict.push(`Historians credit ${best.map((p) => p.label.toLowerCase()).join(' and ')}.`);
  if (worst.length) verdict.push(`They are harder on ${worst.map((p) => p.label.toLowerCase()).join(' and ')}.`);
  if (tyrant) verdict.push('Whatever else is said, the elections stopped, and that is the sentence every account begins with.');
  else if (dark.some((f) => f.public)) verdict.push('The files that surfaced afterwards changed how the whole period is read.');
  if (s.meta.ended) verdict.push(`It ended the way it did: ${s.meta.ended.reason.replace(/([A-Z])/g, ' $1').toLowerCase()}.`);

  return { score: Math.round(score), grade, headline: HEADLINES[grade]!, parts: sorted, verdict, yearsInPower: years };
}
