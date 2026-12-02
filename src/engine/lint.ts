/**
 * Storylet linter: catches broken placeholders, unknown cast refs and
 * scheduled storylets that do not exist before a player ever sees them.
 * A queued storylet inherits the cast of whatever scheduled it, so its
 * allowed roles are its own plus every role its schedulers bind.
 */
import type { Storylet } from './storylets';
import { PLACEHOLDER } from './templates';
import type { Condition, Effect } from './types';

function refsInCondition(c: Condition | undefined, out: string[]): void {
  if (!c) return;
  if ('all' in c) return c.all.forEach((x) => refsInCondition(x, out));
  if ('any' in c) return c.any.forEach((x) => refsInCondition(x, out));
  if ('not' in c) return refsInCondition(c.not, out);
  if ('alive' in c) out.push(c.alive);
  if ('opinion' in c) out.push(c.opinion.from, c.opinion.about);
  if ('factPublic' in c) out.push(c.factPublic);
}

interface Scan {
  refs: string[];
  binds: string[];
  schedules: string[];
  texts: string[];
}

function scanEffects(effects: readonly Effect[] | undefined, out: Scan): void {
  for (const e of effects ?? []) {
    if ('memory' in e) out.refs.push(e.who, e.about);
    if ('status' in e) out.refs.push(e.status);
    if ('fact' in e) {
      out.refs.push(e.fact.subjectId, ...e.fact.knownBy, ...e.fact.implicates);
      out.texts.push(e.fact.summary);
      if (e.bindAs) out.binds.push(e.bindAs);
    }
    if ('log' in e) out.texts.push(e.log);
    if ('crisis' in e) {
      out.texts.push(e.crisis.title);
      if (e.crisis.minister) out.refs.push(e.crisis.minister);
      if (e.crisis.checkInStorylet) out.schedules.push(e.crisis.checkInStorylet);
      if (e.bindAs) out.binds.push(e.bindAs);
    }
    if ('crisisResponse' in e) out.refs.push(e.crisisResponse);
    if ('endCrisis' in e) out.refs.push(e.endCrisis);
    if ('schedule' in e) {
      if (e.schedule.storylet) out.schedules.push(e.schedule.storylet);
      refsInCondition(e.schedule.when, out.refs);
      scanEffects(e.schedule.effects, out);
    }
  }
}

function scan(st: Storylet): Scan {
  const out: Scan = { refs: [], binds: [], schedules: [], texts: [st.title, st.text] };
  scanEffects(st.effects, out);
  scanEffects(st.onFire, out);
  for (const c of st.choices) {
    out.texts.push(c.label, c.outcome ?? '');
    scanEffects(c.effects, out);
  }
  return out;
}

/** Storylets the engine itself schedules (not authored effects). */
const SYSTEM_SCHEDULED = new Set(['court-vacancy', 'court-vacancy-opp', 'special-counsel', 'impeachment-inquiry', 'impeachment-caucus', 'twenty-fifth', 'convention']);

export function lintStorylets(library: readonly Storylet[]): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const st of library) {
    if (ids.has(st.id)) errors.push(`${st.id}: duplicate id`);
    ids.add(st.id);
  }

  const scans = new Map(library.map((st) => [st.id, scan(st)]));
  const own = (st: Storylet) => [...Object.keys(st.cast ?? {}), ...(st.provides ?? []), ...(scans.get(st.id)?.binds ?? [])];
  const inherited = new Map<string, Set<string>>();
  for (const st of library) {
    for (const target of scans.get(st.id)?.schedules ?? []) {
      if (!ids.has(target)) errors.push(`${st.id}: schedules unknown storylet "${target}"`);
      const set = inherited.get(target) ?? new Set<string>();
      own(st).forEach((r) => set.add(r));
      inherited.set(target, set);
    }
  }

  for (const st of library) {
    const sc = scans.get(st.id) as Scan;
    const roles = new Set([...own(st), ...(inherited.get(st.id) ?? [])]);
    for (const r of sc.refs) {
      if (r.startsWith('@') && !roles.has(r.slice(1))) errors.push(`${st.id}: effect refers to unknown role "${r}"`);
    }
    for (const t of sc.texts) {
      for (const m of t.matchAll(PLACEHOLDER)) {
        const role = m[1] as string;
        if (role !== 'player' && role !== 'date' && !roles.has(role)) {
          errors.push(`${st.id}: placeholder ${m[0]} has no cast role`);
        }
      }
    }
    if (st.queuedOnly && !inherited.has(st.id) && !SYSTEM_SCHEDULED.has(st.id)) errors.push(`${st.id}: queued-only but nothing schedules it`);
  }
  return errors;
}
