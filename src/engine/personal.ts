/**
 * The player as a person: health that age and stress wear down, a spouse,
 * and the two staff closest to them. A good chief of staff takes some of the
 * strain; a good press secretary takes the heat out of stories faster. When
 * health fails the cabinet starts reading the 25th Amendment.
 */
import { addStat } from './effects';
import { log } from './log';
import { clamp } from './memory';
import type { Rng } from './rng';
import type { Character, GameState, Personal } from './types';

export const STAFF_POSTS = { chief: 'White House Chief of Staff', press: 'White House Press Secretary' } as const;

export function initPersonal(age: number | undefined, spouse: string): Personal {
  return { health: clamp(30, 100, 100 - Math.max(0, (age ?? 55) - 50) * 1.1), stress: 15, spouse, recordsPublic: false };
}

export function staff(s: GameState, key: keyof typeof STAFF_POSTS): Character | undefined {
  return Object.values(s.characters).find((c) => c.status === 'active' && c.post === STAFF_POSTS[key] && c.partyId === s.meta.playerPartyId);
}

/** How heavily the office weighs right now, 0–100. */
export function stressNow(s: GameState): number {
  const crises = Object.values(s.crises).filter((c) => c.outcome === null).length;
  const wars = Object.values(s.wars ?? {}).filter((w) => w.outcome === null).length;
  const scandals = Object.values(s.scandals).filter((x) => x.stage !== 'resolved' && x.subjectId === s.meta.playerId).length;
  const removal = (s.removals ?? []).some((x) => x.outcome === null) ? 20 : 0;
  const chief = staff(s, 'chief');
  const relief = chief ? chief.traits.competence * 0.3 : 0;
  return clamp(0, 100, (crises * 6 + wars * 12 + scandals * 6 + removal + (s.stats.approval < 35 ? 10 : 0)) * (1 - relief));
}

export function tickPersonalMonthly(s: GameState, r: Rng): void {
  const p = s.personal;
  if (!p) return;
  const me = s.characters[s.meta.playerId];
  p.stress = Math.round(p.stress + 0.5 * (stressNow(s) - p.stress));
  const age = me?.age ?? 55;
  p.health = Math.round(clamp(5, 100, p.health + 0.7 - Math.max(0, age - 60) / 30 - p.stress / 55) * 10) / 10;
  // A good press secretary cools the stories about you.
  const press = staff(s, 'press');
  if (press) for (const sc of Object.values(s.scandals)) if (sc.subjectId === s.meta.playerId && sc.stage !== 'resolved') sc.heat = Math.max(0, sc.heat - press.traits.competence * 3);
  if (s.flags['health:incapacitated'] && typeof s.flags['health:until'] === 'number' && s.meta.day >= (s.flags['health:until'] as number)) {
    delete s.flags['health:incapacitated'];
    log(s, 'personal', 'You are back at your desk, thinner and slower, insisting you have never felt better.', { tags: ['personal', 'health'] });
  }
  if (p.health < 30 && !s.flags['health:incapacitated'] && r.chance(0.12)) {
    s.flags['health:incapacitated'] = true;
    s.flags['health:until'] = s.meta.day + 30;
    addStat(s, 'approval', p.recordsPublic ? -1 : -3);
    addStat(s, 'leadershipSecurity', -5);
    log(s, 'personal', p.recordsPublic ? 'You are admitted to Walter Reed for tests. The bulletin is frank, and the country is mostly sympathetic.' : 'You are rushed to Walter Reed. The White House says it is routine; nobody believes it.', {
      tags: ['personal', 'health', 'hospital'],
    });
  }
}

export function takeTimeOff(s: GameState): void {
  s.personal.health = clamp(0, 100, s.personal.health + 6);
  s.personal.stress = Math.max(0, s.personal.stress - 15);
  addStat(s, 'approval', -0.3);
  log(s, 'personal', `You take a week away with ${s.personal.spouse || 'family'}. The opposition counts the rounds of golf.`, { tags: ['personal', 'rest'] });
}

export function releaseRecords(s: GameState): void {
  s.personal.recordsPublic = true;
  const fine = s.personal.health >= 50;
  addStat(s, 'approval', fine ? 0.5 : -1.5);
  log(s, 'personal', fine ? 'Your physician releases your full records: a clean bill of health, give or take a cholesterol number.' : 'Your physician releases your full records. The cable panels discuss them for a week.', {
    tags: ['personal', 'records'],
  });
}
