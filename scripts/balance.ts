/**
 * Headless balance runs: a simple bot plays many seeded runs and we look at
 * the distributions. Usage:
 *   npm run balance -- --runs 200 --days 730 --party rep
 */
import { advance, computeLegacy, createGame, listActions, step, type GameState, type PlayerAction } from '../src/engine';
import { rng, seedRng, type Rng } from '../src/engine/rng';
import { findStorylet } from '../src/engine/storylets';
import { getPack } from '../src/engine/pack';
import { registerPacks } from '../src/packs';

export interface RunSummary {
  seed: string;
  endedBy: string | null;
  daysPlayed: number;
  finalApproval: number;
  finalStability: number;
  scandals: number;
  charged: number;
  storyletFires: Record<string, number>;
  grade: string;
  parts: string;
  legacy: number;
  presidencies: number;
  crises: number;
  laws: number;
}

function others(s: GameState) {
  return Object.values(s.characters).filter((c) => c.status === 'active' && c.id !== s.meta.playerId);
}

/** Picks plausible parameters for an action, or null if it has no sensible target. */
function paramsFor(s: GameState, id: string, r: Rng, careful = false): PlayerAction['params'] | null {
  const me = s.meta.playerId;
  const party = others(s).filter((c) => c.partyId === s.meta.playerPartyId);
  const opponents = others(s).filter((c) => c.partyId !== null && c.partyId !== s.meta.playerPartyId);
  const pickId = (xs: { id: string }[]) => (xs.length ? r.pick(xs).id : null);
  switch (id) {
    case 'speech':
    case 'declareEmergency':
    case 'purgeCourts':
    case 'suspendElections':
    case 'proclaimRule':
    case 'organiseRally':
    case 'buildNetwork':
    case 'courtOfficers':
    case 'generalStrike':
    case 'launchUprising':
      return {};
    case 'introduceBill': {
      const ok = getPack(s.meta.countryId).bills.filter((b) => !Object.values(s.bills).some((x) => x.billId === b.id));
      return ok.length && r.chance(0.3) ? { billId: r.pick(ok).id } : null;
    }
    case 'whipVotes':
    case 'cutDeal': {
      const open = Object.values(s.bills).filter((b) => b.stage === 'house' || b.stage === 'senate');
      return open.length ? { billStateId: r.pick(open).id } : null;
    }
    case 'phoneLeader': {
      const ns = Object.values(s.nations);
      return ns.length ? { nationId: r.pick(ns).id, approach: r.pick(careful ? ['compliment', 'compliment', 'promise', 'ask'] : ['compliment', 'compliment', 'promise', 'ask', 'insult']) } : null;
    }
    case 'holdRally':
    case 'openOffice':
      return { unitId: r.pick(['PA', 'MI', 'WI', 'GA', 'AZ', 'NV', 'NC']) };
    case 'autoCampaign': {
      const f = s.campaign.funds[s.meta.playerPartyId] ?? 0;
      return f > 5 ? { amount: Math.floor(f * 0.7) } : null;
    }
    case 'fundraiser':
      return {};
    case 'shutOutlet': {
      const open = Object.values(s.outlets).filter((o) => !o.banned);
      return open.length ? { outletId: r.pick(open).id } : null;
    }
    case 'courtTycoon': {
      const t = pickId(others(s).filter((c) => c.kind === 'tycoon'));
      return t ? { targetId: t } : null;
    }
    case 'regulate':
    case 'nationalise': {
      const cos = Object.values(s.companies).filter((c) => c.status === 'private');
      return cos.length && r.chance(0.3) ? { companyId: r.pick(cos).id } : null;
    }
    case 'praise':
    case 'rebuke': {
      const t = pickId(party);
      return t ? { targetId: t, publicly: r.chance(0.3) } : null;
    }
    case 'promise': {
      const t = pickId(party);
      return t ? { targetId: t, key: 'support on the next bill', dueInDays: r.int(30, 120) } : null;
    }
    case 'keepPromise': {
      const open = s.promises.filter((p) => !p.fulfilled);
      return open.length ? { promiseId: r.pick(open).id } : null;
    }
    case 'sack': {
      const t = pickId(party.filter((c) => c.kind === 'minister' && c.post));
      return t && r.chance(0.2) ? { targetId: t } : null;
    }
    case 'surveil':
    case 'orderArrest': {
      const t = pickId(opponents);
      return t ? { targetId: t } : null;
    }
    case 'leakFact': {
      const known = Object.values(s.facts).filter((f) => !f.public && f.knownBy.includes(me) && f.subjectId !== me);
      return known.length ? { factId: r.pick(known).id } : null;
    }
    case 'coverUp': {
      const mine = Object.values(s.scandals).filter((x) => x.stage !== 'resolved' && x.subjectId === me);
      const fixer = others(s).find((c) => c.kind === 'official');
      return mine.length && fixer ? { scandalId: r.pick(mine).id, executorId: fixer.id } : null;
    }
    default:
      return null;
  }
}

function spendWeek(s: GameState, r: Rng, careful: boolean): GameState {
  let cur = s;
  for (let attempt = 0; attempt < 8; attempt++) {
    const options = listActions(cur).filter((a) => a.available);
    if (options.length === 0) break;
    const a = r.pick(options);
    if (a.id === 'resignOffice') continue;
    if (careful && (a.dark || a.id === 'rebuke' || a.id === 'sack' || a.id === 'leakFact')) continue;
    if (!r.chance(a.dark ? 0.1 : 0.8)) continue;
    const params = paramsFor(cur, a.id, r, careful);
    if (params === null) continue;
    const res = step(cur, { type: a.id, params });
    if (!res.error) cur = res.state;
  }
  return cur;
}

/** A choice that leaves evidence against the player or starts a war. */
function isDarkChoice(effects: readonly unknown[]): boolean {
  return effects.some((e) => {
    const x = e as Record<string, unknown>;
    if (x.world === 'escalate') return true;
    if (x.removal === 'resign' || x.removal === 'stepAside' || x.removal === 'purge') return true;
    const fact = x.fact as { implicates?: string[] } | undefined;
    return Boolean(fact?.implicates?.includes('$player'));
  });
}

function answerDecisions(s: GameState, r: Rng, careful = false): GameState {
  let cur = s;
  while (cur.campaign.debate) cur = step(cur, { type: 'answerDebate', params: { approach: r.pick(['record', 'attack', 'pivot', careful ? 'record' : 'zinger']) } }).state;
  const library = getPack(cur.meta.countryId).storylets;
  for (const p of [...cur.pending]) {
    const st = findStorylet(library, p.storyletId);
    const quits = (i: number) => st!.choices[i]!.effects.some((e) => 'removal' in e && (e.removal === 'resign' || e.removal === 'stepAside'));
    const order = r.shuffle(Array.from({ length: st?.choices.length ?? 0 }, (_, i) => i)).filter((i) => !quits(i) && (!careful || !isDarkChoice(st!.choices[i]!.effects)));
    let answered = false;
    for (const choice of order) {
      const res = step(cur, { type: 'choose', params: { pendingId: p.id, choice } });
      if (!res.error) {
        cur = res.state;
        answered = true;
        break;
      }
    }
    if (!answered) cur = { ...cur, pending: cur.pending.map((x) => (x.id === p.id ? { ...x, interrupt: false } : x)) };
  }
  return cur;
}

export function runBot(seed: string, opts: { countryId: string; partyId: string; days: number; careful?: boolean }): RunSummary {
  registerPacks();
  const r = rng(seedRng(`${seed}/bot`));
  let s = createGame({ countryId: opts.countryId, partyId: opts.partyId, mode: 'presentDay', seed });
  const fires: Record<string, number> = {};
  let lastWeek = -1;
  while (s.meta.day < opts.days && !s.meta.ended) {
    const week = Math.floor((s.meta.day + 1) / 7);
    if (week !== lastWeek) {
      s = spendWeek(s, r, opts.careful ?? false);
      lastWeek = week;
    }
    s = answerDecisions(s, r, opts.careful ?? false);
    const res = advance(s, 'week');
    for (const e of res.log) {
      if (e.tags[0] === 'storylet' && e.tags[1]) fires[e.tags[1]] = (fires[e.tags[1]] ?? 0) + 1;
    }
    s = res.state;
  }
  const scandals = Object.values(s.scandals);
  return {
    seed,
    endedBy: s.meta.ended?.reason ?? null,
    daysPlayed: s.meta.day,
    finalApproval: Math.round(s.stats.approval * 10) / 10,
    finalStability: Math.round(s.stats.stability * 10) / 10,
    scandals: scandals.length,
    charged: scandals.filter((x) => x.outcome === 'charged').length,
    storyletFires: fires,
    parts: computeLegacy(s).parts.map((x) => `${x.label} ${x.points}`).join(', '),
    grade: computeLegacy(s).grade,
    legacy: computeLegacy(s).score,
    presidencies: s.campaign.results.filter((r) => r.kind === 'presidential' && r.winner === s.meta.playerPartyId).length,
    crises: Object.keys(s.crises).length,
    laws: Object.values(s.bills).filter((b) => b.stage === 'law' && b.sponsorParty === s.meta.playerPartyId).length,
  };
}

function percentile(xs: number[], p: number): number {
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] ?? NaN;
}

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? (process.argv[i + 1] as string) : fallback;
}

function main(): void {
  const runs = Number(arg('runs', '100'));
  const days = Number(arg('days', '730'));
  const partyId = arg('party', 'rep');
  const countryId = arg('country', 'us');
  const careful = process.argv.includes('--careful');
  const results = Array.from({ length: runs }, (_, i) => runBot(`balance-${i}`, { countryId, partyId, days, careful }));

  const approval = results.map((x) => x.finalApproval);
  const ends: Record<string, number> = {};
  for (const x of results) ends[x.endedBy ?? 'survived'] = (ends[x.endedBy ?? 'survived'] ?? 0) + 1;
  const fires: Record<string, number> = {};
  for (const x of results) for (const [k, v] of Object.entries(x.storyletFires)) fires[k] = (fires[k] ?? 0) + v;
  const dead = getPack(countryId).storylets.map((st) => st.id).filter((id) => !fires[id]);

  const line = (k: string, v: string | number) => console.log(`${k.padEnd(22)}${v}`);
  console.log(`\n${countryId.toUpperCase()} · party ${partyId} · ${runs} runs × ${days} days\n`);
  line('approval p10/p50/p90', `${percentile(approval, 10)} / ${percentile(approval, 50)} / ${percentile(approval, 90)}`);
  line('scandals per run', (results.reduce((a, x) => a + x.scandals, 0) / runs).toFixed(2));
  line('charged per run', (results.reduce((a, x) => a + x.charged, 0) / runs).toFixed(2));
  line('median days played', percentile(results.map((x) => x.daysPlayed), 50));
  line('crises per run', (results.reduce((a, x) => a + x.crises, 0) / runs).toFixed(2));
  line('own laws per run', (results.reduce((a, x) => a + x.laws, 0) / runs).toFixed(2));
  line('presidential wins', results.reduce((a, x) => a + x.presidencies, 0));
  const legacies = results.map((x) => x.legacy);
  line('legacy p10/p50/p90', `${percentile(legacies, 10)} / ${percentile(legacies, 50)} / ${percentile(legacies, 90)}`);
  const grades: Record<string, number> = {};
  for (const x of results) grades[x.grade] = (grades[x.grade] ?? 0) + 1;
  line('grades', Object.entries(grades).sort().map(([k, v]) => `${k} ${v}`).join(' · '));
  console.log('\nRun endings');
  for (const [k, v] of Object.entries(ends).sort((a, b) => b[1] - a[1])) line(`  ${k}`, v);
  console.log('\nStorylet fires (total)');
  for (const [k, v] of Object.entries(fires).sort((a, b) => b[1] - a[1])) line(`  ${k}`, v);
  console.log(`\nDead storylets: ${dead.length ? dead.join(', ') : 'none'}\n`);
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/balance.ts')) main();
