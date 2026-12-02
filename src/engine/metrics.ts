/**
 * The numbers people feel: petrol, crime, the border, the uninsured,
 * emissions. Each drifts toward what the economy, laws, programmes, orders,
 * wars and the border force imply, and when one goes bad the issue behind
 * it rises and the governing party takes the blame.
 */
import { isLaw } from './congress';
import { bumpSalience, nudgeRecord } from './electorate';
import { clamp } from './memory';
import { activeProgramme } from './programmes';
import type { GameState, Metrics } from './types';

const built = (s: GameState, id: string) => activeProgramme(s, id)?.status === 'complete';
const signed = (s: GameState, id: string) => s.orders[id] !== undefined && !s.flags[`order:struck:${id}`];

/** Where each number is heading this month. */
export function metricTargets(s: GameState): Metrics {
  const e = s.economy;
  const wars = Object.values(s.wars ?? {}).filter((w) => w.outcome === null);
  const blockade = wars.some((w) => w.blockade);
  const petrol =
    3.1 * (1 + (e.inflation - 2) * 0.05) + wars.length * 0.3 + (blockade ? 0.45 : 0) - (isLaw(s, 'energy') ? 0.2 : 0) - (built(s, 'drill-leases') ? 0.2 : 0) - (signed(s, 'eo-drill') ? 0.1 : 0) + (signed(s, 'eo-climate') ? 0.1 : 0);
  const crossings = 60 * (1.8 - s.defense.border / 60) - (isLaw(s, 'border') ? 12 : 0) - (signed(s, 'eo-border') ? 6 : 0);
  const crime = 380 * (1 + (e.unemployment - 4.3) * 0.05) - (isLaw(s, 'gun-safety') ? 22 : 0) - (built(s, 'border-tech') ? 5 : 0);
  const uninsured = 8 + (e.unemployment - 4.3) * 0.4 - (isLaw(s, 'healthcare') ? 4 : 0);
  const emissions =
    4800 - (isLaw(s, 'climate') ? 600 : 0) - (built(s, 'grid') ? 150 : 0) - (built(s, 'reactors') ? 200 : 0) + (isLaw(s, 'energy') ? 150 : 0) + (built(s, 'drill-leases') ? 80 : 0) + (signed(s, 'eo-drill') ? 80 : 0) - (signed(s, 'eo-climate') ? 80 : 0) + (e.gdpGrowth - 2) * 40;
  return { petrol: clamp(1.8, 7, petrol), crime: clamp(200, 700, crime), crossings: clamp(5, 300, crossings), uninsured: clamp(2, 20, uninsured), emissions: clamp(2500, 6500, emissions) };
}

export function tickMetricsMonthly(s: GameState): void {
  const m = s.metrics;
  if (!m) return;
  const t = metricTargets(s);
  m.petrol = Math.round((m.petrol + 0.3 * (t.petrol - m.petrol)) * 100) / 100;
  m.crossings = Math.round(m.crossings + 0.25 * (t.crossings - m.crossings));
  m.crime = Math.round(m.crime + 0.15 * (t.crime - m.crime));
  m.uninsured = Math.round((m.uninsured + 0.15 * (t.uninsured - m.uninsured)) * 10) / 10;
  m.emissions = Math.round(m.emissions + 0.1 * (t.emissions - m.emissions));
  const gov = Object.values(s.parties).find((p) => p.inGovernment)?.id;
  const blame = (issue: string, badness: number) => {
    if (badness <= 0) return;
    bumpSalience(s, issue, Math.min(4, badness * 4));
    if (gov) nudgeRecord(s, issue, gov, -Math.min(0.03, badness * 0.02));
  };
  blame('prices', (m.petrol - 3.5) / 0.8);
  blame('immigration', (m.crossings - 80) / 40);
  blame('crime', (m.crime - 410) / 60);
  blame('healthcare', (m.uninsured - 9.5) / 2);
  blame('climate', (m.emissions - 5000) / 400);
}
