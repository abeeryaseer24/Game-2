/** Prints the legacy breakdown of a few careful bot runs: npx tsx scripts/legacy-peek.ts dem */
import { registerPacks } from '../src/packs';
import { runBot } from './balance';

registerPacks();
const party = process.argv[2] ?? 'dem';
for (const seed of ['balance-1', 'balance-2', 'balance-3', 'balance-4']) {
  const r = runBot(seed, { countryId: 'us', partyId: party, days: 2200, careful: true });
  console.log(`${seed} ${r.endedBy ?? 'survived'} ${r.grade} ${r.legacy}\n   ${r.parts}`);
}
