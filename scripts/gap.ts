/**
 * Why one party's presidents do worse than the other's: runs careful bots and
 * prints each presidency's approval, Congress and results at key dates.
 * Usage: npx tsx scripts/gap.ts dem 12
 */
import { advance, createGame, step, type GameState } from '../src/engine';
import { effortScore, nationalShare, twoParties, unitShare } from '../src/engine/elections';
import { unitBlocSwing } from '../src/engine/electorate';
import { managerOf, mateStateSwing } from '../src/engine/trail';
import { getPack } from '../src/engine/pack';
import { registerPacks } from '../src/packs';

registerPacks();
const party = process.argv[2] ?? 'dem';
const runs = Number(process.argv[3] ?? 10);

function forward(s: GameState, until: string): GameState {
  let cur = s;
  while (cur.meta.date < until && !cur.meta.ended) {
    while (cur.campaign.debate) cur = step(cur, { type: 'answerDebate', params: { approach: 'record' } }).state;
    cur = { ...cur, pending: cur.pending.map((p) => ({ ...p, interrupt: false })) };
    cur = advance(cur, 'week').state;
  }
  return cur;
}

const snap = (s: GameState, label: string) => {
  const [right] = twoParties(s);
  const seats = (id: string) => s.legislature.chambers.map((c) => `${c.id[0]}${c.byParty[party] ?? 0}`).join('/');
  return `${label} ${s.meta.role.padEnd(10)} appr ${s.stats.approval.toFixed(0).padStart(2)} nat ${nationalShare(s)[party]!.toFixed(1)} ${seats(right)} gdp ${s.economy.gdpGrowth.toFixed(1)} inf ${s.economy.inflation.toFixed(1)} un ${s.economy.unemployment.toFixed(1)} raised ${Object.entries(s.campaign.raised).map(([k, v]) => `${k}:${Math.round(v)}`).join(' ')} spent ${Object.entries(s.campaign.spent).map(([k, v]) => `${k}:${Math.round(v)}`).join(' ')} PAeff ${(() => { const e = s.campaign.effort.PA; return e ? Object.entries(e.ads).map(([k, v]) => `${k}:${Math.round(v)}`).join(' ') : '-'; })()}`;
};

let won32 = 0;
for (let i = 0; i < runs; i++) {
  let s = createGame({ countryId: 'us', partyId: party, mode: 'presentDay', seed: `gap-${i}` });
  const lines: string[] = [];
  for (const d of ['2028-10-01', '2029-03-01', '2030-10-01', '2031-06-01', '2032-10-01', '2032-11-10']) {
    s = forward(s, d);
    lines.push(snap(s, d));
    if (d === '2032-10-01' && process.argv[4] === 'parts') {
      const [right, left] = twoParties(s);
      for (const id of ['PA', 'MI', 'WI', 'GA', 'AZ', 'NC', 'NV']) {
        const u = getPack('us').units.find((x) => x.id === id)!;
        const e = s.campaign.effort[id];
        const eff = effortScore(e, right, u, managerOf(s, right)) - effortScore(e, left, u, managerOf(s, left));
        lines.push(`   ${id} ${party} ${unitShare(s, u)[party]!.toFixed(1)} lean ${u.lean} effortR ${eff.toFixed(1)} blocsR ${unitBlocSwing(s, u).toFixed(1)} mateR ${mateStateSwing(s, u.state).toFixed(1)} natR ${nationalShare(s)[right]!.toFixed(1)}`);
      }
      lines.push(`   blocs ${JSON.stringify(s.electorate?.mood)} fav ${JSON.stringify(s.electorate?.favour)}`);
    }
    if (s.meta.ended) break;
  }
  const res = s.campaign.results.filter((r) => r.kind === 'presidential').map((r) => `${r.date.slice(0, 4)} ${r.winner} ${r.ev[r.winner ?? ''] ?? 0}`);
  if (s.campaign.results.some((r) => r.date.startsWith('2032') && r.winner === party)) won32++;
  console.log(`\nrun ${i}: ${res.join(', ')} ${s.meta.ended ? `ended ${s.meta.ended.reason}` : ''}`);
  for (const l of lines) console.log('  ' + l);
}
console.log(`\n${party} won 2032 in ${won32}/${runs}`);
