/**
 * Tycoons and their companies. Money follows opinion: warm tycoons donate
 * and soften their outlets, hostile ones turn their outlets and fund your
 * rivals, frightened ones move their money abroad.
 */
import { addPolicy } from './economy';
import { addStat } from './effects';
import { log } from './log';
import { clamp, opinion } from './memory';
import type { Rng } from './rng';
import type { Character, Company, GameState } from './types';

export const DEMOCRATIC: ReadonlySet<string> = new Set(['democracy', 'revolutionary']);

export function tycoons(s: GameState): Character[] {
  return Object.values(s.characters).filter((c) => c.kind === 'tycoon' && c.status === 'active');
}

export function holdings(s: GameState, ownerId: string): Company[] {
  return Object.values(s.companies).filter((co) => co.ownerId === ownerId && co.status === 'private');
}

export function wealth(s: GameState, ownerId: string): number {
  return holdings(s, ownerId).reduce((a, co) => a + co.value, 0);
}

export function outletOwner(s: GameState, outletId: string): string | null {
  return Object.values(s.companies).find((co) => co.status === 'private' && co.outletIds.includes(outletId))?.ownerId ?? null;
}

export function tickBusinessMonthly(s: GameState, r: Rng): void {
  const e = s.economy;
  for (const co of Object.values(s.companies)) {
    if (co.status !== 'private') continue;
    co.value = Math.max(1, co.value * (1 + (e.gdpGrowth - e.trendGrowth) / 50 + r.normal(0, 0.03)));
  }

  const rivals = Object.values(s.characters).filter((c) => c.status === 'active' && c.goal.kind === 'becomeLeader');
  let weighted = 0;
  let total = 0;
  for (const t of tycoons(s)) {
    const w = wealth(s, t.id);
    if (w <= 0) continue;
    const o = opinion(s, t.id, s.meta.playerId);
    const zeal = t.goal.kind === 'influence' ? 1.5 : 1;
    weighted += o * w;
    total += w;

    if (o > 0.3) {
      addStat(s, 'politicalCapital', clamp(1, 3, (1 + w / 1500) * zeal));
      for (const co of holdings(s, t.id)) for (const id of co.outletIds) {
        const out = s.outlets[id];
        if (out && !out.banned) out.relation = Math.min(1, out.relation + 0.05);
      }
    } else if (o < -0.3) {
      for (const co of holdings(s, t.id)) for (const id of co.outletIds) {
        const out = s.outlets[id];
        if (!out || out.banned) continue;
        out.relation = Math.max(-1, out.relation - 0.1);
        addStat(s, 'approval', -0.6 * out.reach * zeal);
      }
      for (const rv of rivals) s.flags[`plot:${rv.id}`] = (typeof s.flags[`plot:${rv.id}`] === 'number' ? (s.flags[`plot:${rv.id}`] as number) : 0) + 1;
      if (r.chance(0.15)) log(s, 'business', `${t.name}'s money is turning up in your opponents' accounts.`, { tags: ['business', 'hostile'], refs: [t.id] });
    }

    if (!DEMOCRATIC.has(s.regime.type) && o < 0.2 && r.chance(0.3)) {
      addPolicy(s, { label: `Capital flight: ${t.name}`, growth: -0.2, inflation: 0.1, deficit: 0, lagDays: 30, durationDays: 90 });
      log(s, 'business', `${t.name} quietly moves assets offshore.`, { tags: ['business', 'flight'], refs: [t.id] });
    }
  }
  const avg = total > 0 ? weighted / total : 0;
  s.powerBases.elites = clamp(0, 100, s.powerBases.elites + 0.3 * (50 + 50 * avg - s.powerBases.elites));
}
