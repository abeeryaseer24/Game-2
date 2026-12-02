/**
 * Things a President can pay for. Costs are first-pass figures in $bn, set
 * against real programmes of similar size; verified in the content pass.
 * Ideology is how Congress reads the request when asked to appropriate it.
 */
import type { ProgrammeDef } from '../../engine/pack';

export const US_PROGRAMMES: ProgrammeDef[] = [
  // ── The border ─────────────────────────────────────────────────────────
  {
    id: 'border-barrier', title: 'Southern border barrier', category: 'border',
    summary: 'Four hundred miles of steel bollard wall, roads and sensors along the gaps.',
    cost: 25, months: 18, upkeep: 1, ideology: 0.7,
    defense: { border: 18 }, issues: { immigration: 0.2 }, blocs: { rural: 1.5, latino: -1.5 }, states: ['TX', 'AZ'],
  },
  {
    id: 'border-agents', title: 'Border enforcement surge', category: 'border',
    summary: 'Ten thousand more agents, detention beds and deportation flights.',
    cost: 14, months: 8, upkeep: 5, ideology: 0.6,
    defense: { border: 14 }, issues: { immigration: 0.15 }, blocs: { rural: 1, latino: -1 },
  },
  {
    id: 'asylum-courts', title: 'Clear the asylum backlog', category: 'border',
    summary: 'Six hundred new immigration judges and the staff to decide cases in months, not years.',
    cost: 5, months: 10, upkeep: 1, ideology: 0,
    defense: { border: 8 }, issues: { immigration: 0.1 }, blocs: { latino: 0.5 },
  },
  {
    id: 'border-tech', title: 'Virtual wall: towers, drones and scanners', category: 'border',
    summary: 'Surveillance towers, aerostats and port scanners for fentanyl at the crossings.',
    cost: 8, months: 12, upkeep: 1, ideology: 0.2,
    defense: { border: 10 }, issues: { immigration: 0.1, crime: 0.05 }, states: ['AZ', 'CA'],
  },

  // ── Defence ────────────────────────────────────────────────────────────
  {
    id: 'munitions', title: 'Munitions surge', category: 'defense',
    summary: 'New lines for artillery shells, interceptors and precision missiles, running three shifts.',
    cost: 30, months: 12, upkeep: 3, ideology: 0.3,
    defense: { munitions: 35, readiness: 3 }, issues: { foreign: 0.08 }, blocs: { union: 0.5 }, states: ['PA', 'AZ', 'AL'],
  },
  {
    id: 'shipbuilding', title: 'Thirty new hulls', category: 'defense',
    summary: 'Destroyers, attack submarines and the dry docks to build them, over three years.',
    cost: 95, months: 36, upkeep: 6, ideology: 0.35,
    defense: { readiness: 14 }, stimulus: { growth: 0.06, inflation: 0.03 }, issues: { foreign: 0.1 }, blocs: { union: 1 }, states: ['VA', 'ME', 'CT', 'MS'],
  },
  {
    id: 'missile-shield', title: 'Homeland missile shield', category: 'defense',
    summary: 'Space sensors and interceptor batteries to stop a ballistic strike on American cities.',
    cost: 70, months: 30, upkeep: 4, ideology: 0.5,
    defense: { readiness: 10 }, issues: { foreign: 0.12 }, states: ['AK', 'CO', 'AL'],
    effects: [{ log: 'The first interceptor battery of the homeland shield goes live. Moscow and Pyongyang call it destabilising.' }],
  },
  {
    id: 'drone-fleet', title: 'Autonomous drone fleet', category: 'defense',
    summary: 'Ten thousand cheap attack and surveillance drones, bought from new defence firms.',
    cost: 18, months: 12, upkeep: 2, ideology: 0.3,
    defense: { readiness: 8, munitions: 6 }, issues: { foreign: 0.05 },
    effects: [{ memory: 'favour', who: 'ty-halloran', about: '$player' }],
  },
  {
    id: 'arms-allies', title: 'Arms for allies', category: 'defense',
    summary: 'Air defences and ammunition shipped to partners under threat, from existing stocks.',
    cost: 15, months: 3, upkeep: 0, ideology: 0.1,
    defense: { munitions: -8 }, issues: { foreign: 0.06 },
    effects: [
      { memory: 'favour', who: 'ua-leader', about: '$player' },
      { memory: 'favour', who: 'tw-leader', about: '$player' },
      { memory: 'favour', who: 'il-leader', about: '$player' },
      { memory: 'threatened', who: 'ru-leader', about: '$player', scale: 0.5 },
    ],
  },
  {
    id: 'war-production', title: 'Defense Production Act surge', category: 'defense', requires: 'war',
    summary: 'Orders factories onto war production: shells, drones, vehicles. Prices rise; so does output.',
    cost: 45, months: 6, upkeep: 0, ideology: 0.2,
    defense: { munitions: 30, readiness: 6 }, stimulus: { growth: 0.15, inflation: 0.35 }, blocs: { union: 1.5 }, states: ['MI', 'OH', 'PA'],
  },

  // ── Infrastructure, energy, industry ──────────────────────────────────
  {
    id: 'highways', title: 'Highways and bridges', category: 'infrastructure',
    summary: 'Rebuild forty thousand bridges rated poor and repave the interstates.',
    cost: 110, months: 36, upkeep: 2, ideology: 0,
    stimulus: { growth: 0.12, inflation: 0.05 }, lasting: { growth: 0.08, inflation: 0, years: 8 }, issues: { economy: 0.12 }, blocs: { union: 2, rural: 0.5 }, states: ['PA', 'OH', 'MI', 'WI'],
  },
  {
    id: 'broadband', title: 'Rural broadband', category: 'infrastructure',
    summary: 'Fibre to every farm and small town that still has none.',
    cost: 42, months: 24, upkeep: 1, ideology: -0.05,
    stimulus: { growth: 0.04, inflation: 0.01 }, lasting: { growth: 0.03, inflation: 0, years: 10 }, issues: { economy: 0.06 }, blocs: { rural: 2 }, states: ['IA', 'GA', 'NC'],
  },
  {
    id: 'grid', title: 'National grid overhaul', category: 'energy',
    summary: 'New high-voltage lines, transformers and storage, so a cold snap does not black out a state.',
    cost: 75, months: 30, upkeep: 2, ideology: -0.2,
    stimulus: { growth: 0.08, inflation: 0.03 }, lasting: { growth: 0.05, inflation: -0.05, years: 10 }, issues: { climate: 0.12, prices: 0.06 }, blocs: { young: 1 }, states: ['TX', 'AZ', 'NV'],
  },
  {
    id: 'reactors', title: 'Small modular reactors', category: 'energy',
    summary: 'Twenty factory-built nuclear plants on old coal sites.',
    cost: 40, months: 48, upkeep: 1, ideology: 0.1,
    lasting: { growth: 0.04, inflation: -0.08, years: 15 }, issues: { climate: 0.1, prices: 0.08 }, blocs: { union: 1 }, states: ['WV', 'WY', 'TN'],
  },
  {
    id: 'drill-leases', title: 'Strategic reserve refill and new leases', category: 'energy',
    summary: 'Buy oil back into the strategic reserve and open federal land for drilling.',
    cost: 12, months: 6, upkeep: 0, ideology: 0.55,
    lasting: { growth: 0.03, inflation: -0.1, years: 4 }, issues: { prices: 0.1, climate: -0.12 }, blocs: { rural: 1, young: -1 }, states: ['ND', 'NM', 'AK'],
  },
  {
    id: 'fabs', title: 'Chip fabs in the heartland', category: 'industry',
    summary: 'Grants that pull three leading-edge chip plants home from Asia.',
    cost: 50, months: 30, upkeep: 0, ideology: 0.05,
    stimulus: { growth: 0.05, inflation: 0.02 }, lasting: { growth: 0.07, inflation: 0, years: 10 }, issues: { economy: 0.1 }, blocs: { union: 1 }, states: ['AZ', 'OH', 'TX'],
    effects: [{ memory: 'favour', who: 'ty-tan', about: '$player' }],
  },
  {
    id: 'housing', title: 'Build two million homes', category: 'infrastructure',
    summary: 'Loans and land for starter homes and rentals in the cities priced out of reach.',
    cost: 60, months: 30, upkeep: 1, ideology: -0.3,
    stimulus: { growth: 0.06, inflation: 0.02 }, lasting: { growth: 0.02, inflation: -0.08, years: 8 }, issues: { prices: 0.12 }, blocs: { young: 2.5, latino: 1 },
  },

  // ── Money in people's pockets ─────────────────────────────────────────
  {
    id: 'relief-checks', title: 'Relief checks', category: 'relief',
    summary: 'A thousand dollars to every adult earning under a hundred thousand.',
    cost: 220, months: 1, upkeep: 0, ideology: -0.2,
    stimulus: { growth: 0.5, inflation: 0.45 }, issues: { prices: 0.05 }, blocs: { young: 1, latino: 1, black: 1, union: 1 },
    effects: [{ stat: 'approval', delta: 2.5 }],
  },
  {
    id: 'gas-holiday', title: 'Federal gas tax holiday', category: 'relief',
    summary: 'Suspends the eighteen-cent federal gas tax for six months.',
    cost: 22, months: 6, upkeep: 0, ideology: 0.1,
    stimulus: { growth: 0.04, inflation: -0.1 }, issues: { prices: 0.08 }, blocs: { rural: 1, seniors: 0.5 },
  },
  {
    id: 'child-care', title: 'Child-care subsidy', category: 'relief',
    summary: 'Caps child-care costs at seven per cent of income for working families.',
    cost: 55, months: 12, upkeep: 4, ideology: -0.45,
    stimulus: { growth: 0.05, inflation: 0.03 }, issues: { prices: 0.1, economy: 0.04 }, blocs: { suburbanWomen: 2, latino: 1 },
  },
];
