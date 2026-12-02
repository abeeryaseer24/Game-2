/**
 * Time and political capital, the two things every action spends.
 *
 * Time: a working week of ten agenda slots, refilled every Monday. Up to
 * three unused slots carry into the next week, so a quiet week is never
 * wasted, but nobody can hoard a month of them.
 *
 * Capital: earned every Monday from how popular you are, how happy your
 * party is, and the office you hold; spent on anything that asks other
 * people to do something for you. It cannot go below zero: when it runs
 * out, you wait or win something.
 */
import { addStat } from './effects';
import { clamp } from './memory';
import type { GameState } from './types';

export const AGENDA = {
  slotsPerWeek: 10,
  carryOver: 3,
  capitalCap: 100,
} as const;

export interface IncomePart {
  label: string;
  value: number;
}

/** This week's capital income and where it comes from. */
export function capitalIncome(s: GameState): { total: number; parts: IncomePart[] } {
  const player = s.characters[s.meta.playerId];
  const own = Object.values(s.factions).filter((f) => f.partyId === player?.partyId);
  const mood = own.length ? own.reduce((a, f) => a + f.mood, 0) / own.length : 0;
  const head = s.meta.role === 'head';
  const parts: IncomePart[] = [
    { label: head ? 'The office' : 'Leading the opposition', value: head ? 1.2 : 0.9 },
    { label: head ? 'Approval' : 'Party poll', value: clamp(-1, 1.5, (s.stats.approval - (head ? 45 : 38)) / 12) },
    { label: 'Party mood', value: clamp(-0.8, 0.8, mood * 1.6) },
  ];
  const open = Object.values(s.scandals).filter((x) => x.stage !== 'resolved' && x.subjectId === s.meta.playerId).length;
  if (open) parts.push({ label: 'Scandals', value: -0.4 * Math.min(3, open) });
  const raw = parts.reduce((a, p) => a + p.value, 0);
  const total = Math.round(clamp(0, 3.5, raw) * 10) / 10;
  return { total, parts: parts.map((p) => ({ ...p, value: Math.round(p.value * 10) / 10 })) };
}

/** Monday morning: a fresh week of slots and the week's capital. */
export function startWeek(s: GameState): void {
  const carried = Math.min(AGENDA.carryOver, Math.max(0, s.stats.ap));
  s.stats.ap = AGENDA.slotsPerWeek + carried;
  const income = capitalIncome(s).total;
  addStat(s, 'politicalCapital', Math.min(income, AGENDA.capitalCap - s.stats.politicalCapital));
}

/** Days until the next Monday (1–7) from an ISO date. */
export function daysToMonday(iso: string): number {
  const dow = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return ((8 - dow) % 7) || 7;
}

/** Days until the first of next month (1–31). */
export function daysToNextMonth(iso: string): number {
  const d = new Date(`${iso}T00:00:00Z`);
  const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
  return Math.round((next - d.getTime()) / 86400000);
}
