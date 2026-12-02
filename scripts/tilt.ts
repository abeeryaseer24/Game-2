/**
 * How tilted the map is: the right party's national two-party share at which
 * it wins 270 electoral votes and a Senate majority, from state leans alone
 * (no campaign effort, no blocs). Zero tilt means 50%.
 * Usage: npx tsx scripts/tilt.ts
 */
import { US_UNITS } from '../src/packs/us/states';

const at = (national: number) => {
  let ev = 0;
  const flips: string[] = [];
  for (const u of US_UNITS) {
    const share = national + u.lean;
    if (share >= 50) ev += u.ev;
    if (Math.abs(share - 50) < 1 && u.ev >= 6) flips.push(u.id);
  }
  return { ev, flips };
};

let tip = 0;
for (let n = 40; n <= 60; n += 0.1) {
  if (at(n).ev >= 270) {
    tip = n;
    break;
  }
}
const states = US_UNITS.filter((u) => u.id === u.state && u.senateClasses.length);
const senate = (national: number) => states.reduce((a, u) => a + (national + u.lean >= 50 ? 2 : 0), 0);
let stip = 0;
for (let n = 40; n <= 60; n += 0.1) {
  if (senate(n) > 50) {
    stip = n;
    break;
  }
}
const tipping = [...US_UNITS].filter((u) => u.ev > 0).sort((a, b) => a.lean - b.lean);
let acc = 0;
let median = '';
for (const u of [...tipping].reverse()) {
  acc += u.ev;
  if (acc >= 270) {
    median = `${u.name} (lean ${u.lean})`;
    break;
  }
}
console.log(`Right party needs ${tip.toFixed(1)}% nationally for 270 EV (tilt ${(50 - tip).toFixed(1)} toward the right).`);
console.log(`Right party needs ${stip.toFixed(1)}% nationally for a Senate majority from lean alone.`);
console.log(`Tipping-point unit: ${median}.`);
console.log(`At 50/50 the right wins ${at(50).ev} EV and ${senate(50)} Senate seats.`);
