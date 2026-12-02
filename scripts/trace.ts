import { advance, createGame } from '../src/engine';
import { registerPacks } from '../src/packs';
registerPacks();
const party = process.argv[2] ?? 'rep';
let s = createGame({ countryId: 'us', partyId: party, mode: 'presentDay', seed: process.argv[3] ?? 't1' });
for (let m = 0; m < 26 && !s.meta.ended; m++) {
  for (let d = 0; d < 30 && !s.meta.ended; d++) {
    s = { ...s, pending: s.pending.map((p) => ({ ...p, interrupt: false })), campaign: { ...s.campaign, debate: null } };
    s = advance(s, 'day').state;
  }
  const open = Object.values(s.crises).filter((c) => !c.outcome).map((c) => c.kind).join(',');
  const sc = Object.values(s.scandals).filter((x) => x.stage !== 'resolved' && x.subjectId === s.meta.playerId).length;
  console.log(s.meta.date, 'appr', s.stats.approval.toFixed(1), 'stab', s.stats.stability.toFixed(0), 'sec', s.stats.leadershipSecurity.toFixed(0), 'g', s.economy.gdpGrowth.toFixed(1), 'inf', s.economy.inflation.toFixed(1), 'crises', open || '-', 'myScandals', sc);
}
console.log('ended', s.meta.ended);
