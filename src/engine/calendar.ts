/** What is coming: elections, primaries, conventions, debates, votes, verdicts, deadlines and lapses. */
import { billDef } from './congress';
import { getPack } from './pack';
import { programmeDef } from './programmes';
import { daysBetween } from './time';
import type { GameState } from './types';

export interface CalendarItem {
  days: number;
  label: string;
  kind: 'election' | 'congress' | 'campaign' | 'deadline' | 'war' | 'money';
}

export function upcoming(s: GameState, horizon = 120): CalendarItem[] {
  const out: CalendarItem[] = [];
  const add = (days: number, label: string, kind: CalendarItem['kind']) => {
    if (days >= 0 && days <= horizon) out.push({ days, label, kind });
  };
  const pack = getPack(s.meta.countryId);
  const c = s.campaign;
  const year = s.meta.date.slice(0, 4);
  add(daysBetween(s.meta.date, c.nextElection.date), c.nextElection.kind === 'presidential' ? 'Presidential election' : 'Midterm elections', 'election');
  const p = c.primary;
  if (p && !p.winner) {
    const next = p.schedule[p.next];
    if (next) add(daysBetween(s.meta.date, next.date), `Primary: ${next.label}`, 'campaign');
  }
  if (pack.trail && c.nextElection.kind === 'presidential' && c.nextElection.date.startsWith(year)) {
    const gov = Object.values(s.parties).find((x) => x.inGovernment)?.id;
    for (const party of Object.keys(s.parties)) {
      const md = party === gov ? pack.trail.conventions.inParty : pack.trail.conventions.outParty;
      add(daysBetween(s.meta.date, `${year}-${md}`), `${s.parties[party]?.shortName} convention`, 'campaign');
    }
    for (const d of pack.trail.debates) add(daysBetween(s.meta.date, `${year}-${d.monthDay}`), d.label[0]!.toUpperCase() + d.label.slice(1), 'campaign');
  }
  for (const b of Object.values(s.bills)) {
    if (b.stage !== 'house' && b.stage !== 'senate') continue;
    add(b.nextVoteDay - s.meta.day, `${b.stage === 'house' ? 'House' : 'Senate'} vote: ${billDef(s, b.billId)?.title ?? b.billId}`, 'congress');
  }
  const rem = (s.removals ?? []).find((x) => x.outcome === null);
  if (rem) add(rem.nextDay - s.meta.day, rem.stage === 'trial' ? 'Senate verdict on impeachment' : rem.stage === 'house' ? 'House impeachment vote' : rem.stage === 'contest' ? 'Congress rules on the 25th Amendment' : 'Judiciary Committee reports', 'congress');
  if (s.regime.type === 'emergency' && s.regime.until != null) add(s.regime.until - s.meta.day, 'State of emergency lapses', 'deadline');
  const funded = s.flags['fiscal:fundedUntil'];
  if (typeof funded === 'string') add(daysBetween(s.meta.date, funded), 'Government funding runs out', 'deadline');
  if (s.budget) {
    const months = (s.budget.debtLimit - s.budget.debt) / Math.max(1, (Object.values(s.budget.spending).reduce((a, x) => a + x, 0) - Object.values(s.budget.revenue).reduce((a, x) => a + x, 0)) / 12);
    if (months > 0 && months < 6) add(Math.round(months * 30), 'Debt ceiling reached (estimate)', 'deadline');
  }
  for (const w of Object.values(s.wars ?? {})) {
    if (w.outcome !== null) continue;
    if (w.withdrawBy !== null) add(w.withdrawBy - s.meta.day, `Withdrawal from ${s.nations[w.nationId]?.name} ordered by Congress`, 'war');
    else if (!w.authorized) add(w.startedDay + 60 - s.meta.day, `War-powers clock on ${s.nations[w.nationId]?.name}`, 'war');
  }
  for (const pr of Object.values(s.programmes ?? {})) {
    if (pr.status !== 'building') continue;
    add((pr.months - pr.monthsDone) * 30, `${programmeDef(s, pr.defId)?.title ?? 'Programme'} finished`, 'money');
  }
  if (s.flags.transferPending && typeof s.flags.transferPending === 'string') add(daysBetween(s.meta.date, `${Number(year) + (s.meta.date.slice(5) > pack.inauguration ? 1 : 0)}-${pack.inauguration}`), 'Inauguration day', 'election');
  return out.sort((a, b) => a.days - b.days).slice(0, 12);
}
