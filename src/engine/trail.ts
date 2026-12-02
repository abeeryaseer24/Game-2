/**
 * The presidential campaign after the primaries: the running mate, the
 * conventions, the debates and the campaign manager.
 *
 * A running mate brings a home state and blocs that like them, and may bring
 * a secret. Conventions give a bounce that fades over five weeks. Debates are
 * three rounds on the issues voters care about most; the player chooses how
 * to answer each, and the snap poll moves the race for three weeks. A manager
 * changes how far money, offices and words go.
 */
import { addStat } from './effects';
import { bumpSalience, issueTable } from './electorate';
import { addFact } from './facts';
import { log } from './log';
import { clamp } from './memory';
import { getPack } from './pack';
import type { Interrupt } from './pipeline';
import { scheduleItem } from './queue';
import type { Rng } from './rng';
import { deputyPost, holder } from './succession';
import type { Bounce, Character, Debate, DebateApproach, DebateRound, GameState, ManagerStyle } from './types';

export const TRAIL = {
  conventionDays: 35,
  debateDays: 21,
  homeState: 1.5,
} as const;

export const MANAGER: Record<ManagerStyle, { label: string; text: string }> = {
  data: { label: 'A data operation', text: 'Every ad dollar goes a quarter further.' },
  field: { label: 'A field organiser', text: 'Offices and rallies count for forty per cent more.' },
  message: { label: 'A message strategist', text: 'Sharper debates and a bigger convention bounce.' },
};

export const APPROACH: Record<DebateApproach, { label: string; text: string }> = {
  record: { label: 'Stand on your record', text: 'Strong where voters trust your side on this issue.' },
  attack: { label: 'Go after your opponent', text: 'Strong when they have scandals or a weak record here. Risky if you have a temper.' },
  pivot: { label: 'Pivot to your best issue', text: 'Safe. Small gain, and it raises the issue you own.' },
  zinger: { label: 'Go for the line', text: 'Could win the night outright. Could become the clip that ends you.' },
};

function rightParty(s: GameState): string {
  return Object.values(s.parties).sort((a, b) => b.ideology - a.ideology)[0]!.id;
}
const toward = (s: GameState, partyId: string) => (partyId === rightParty(s) ? 1 : -1);
const otherOf = (s: GameState, partyId: string) => Object.keys(s.parties).find((p) => p !== partyId) ?? partyId;

// ── Bounces ────────────────────────────────────────────────────────

export function addBounce(s: GameState, partyId: string, points: number, days: number, source: string): void {
  s.campaign.bounces.push({ partyId, points, day: s.meta.day, days, source });
}

/** Net points a party gains from bounces still fading today. */
export function bounceFor(s: GameState, partyId: string): number {
  let x = 0;
  for (const b of s.campaign.bounces ?? []) {
    const age = s.meta.day - b.day;
    if (age < 0 || age >= b.days) continue;
    const v = b.points * (1 - age / b.days);
    x += b.partyId === partyId ? v : -v;
  }
  return x;
}

// ── Running mates ──────────────────────────────────────────────────

export function mateProfile(s: GameState, id: string): { state?: string; blocs?: Record<string, number> } {
  return getPack(s.meta.countryId).trail?.mates[id] ?? {};
}

/** People the nominee could put on the ticket, best first. */
export function mateShortlist(s: GameState, partyId: string): Character[] {
  const nominee = s.campaign.nominees[partyId];
  const blocs = getPack(s.meta.countryId).blocs ?? [];
  const appeal = (c: Character) => {
    const m = mateProfile(s, c.id);
    const b = Object.entries(m.blocs ?? {}).reduce((a, [id, v]) => a + v * (blocs.find((x) => x.id === id)?.share ?? 0.1), 0);
    return c.traits.competence + b + (m.state ? 0.3 : 0) + (c.post === deputyPost(s) ? 0.5 : 0);
  };
  return Object.values(s.characters)
    .filter(
      (c) =>
        c.status === 'active' &&
        c.partyId === partyId &&
        c.id !== nominee &&
        c.id !== s.meta.playerId &&
        c.title !== 'Former President' &&
        (c.kind === 'partyFigure' || c.kind === 'minister' || c.kind === 'legislator') &&
        (Boolean(getPack(s.meta.countryId).trail?.mates[c.id]) || c.post === deputyPost(s)),
    )
    .sort((a, b) => appeal(b) - appeal(a))
    .slice(0, 6);
}

/** Puts someone on the ticket. Their faction cheers, and the vetting may miss something. */
export function pickRunningMate(s: GameState, partyId: string, id: string, r: Rng): void {
  const c = s.characters[id];
  if (!c) return;
  s.campaign.runningMates[partyId] = id;
  if (c.factionId && s.factions[c.factionId]) {
    const f = s.factions[c.factionId]!;
    f.mood = clamp(-1, 1, f.mood + 0.1);
  }
  const mine = partyId === s.meta.playerPartyId;
  if (r.chance(clamp(0, 0.5, (0.55 - c.traits.integrity) * 0.9))) {
    addFact(s, {
      subjectId: c.id,
      kind: 'vetting',
      summary: `the payments ${c.name} left off the vetting questionnaire`,
      severity: 0.45,
      evidence: 0.45,
      knownBy: [],
      implicates: [c.id],
    });
  }
  const m = mateProfile(s, id);
  log(s, 'campaign', mine ? `You name ${c.name} as your running mate${m.state ? `, a play for ${m.state}` : ''}.` : `${s.parties[partyId]?.shortName ?? partyId} nominee picks ${c.name} as running mate.`, {
    tags: ['campaign', 'ticket'],
    refs: [c.id],
  });
}

/** Points toward the right party a unit gets from the running mates' home states. */
export function mateStateSwing(s: GameState, state: string): number {
  let x = 0;
  for (const [party, id] of Object.entries(s.campaign.runningMates ?? {})) {
    if (mateProfile(s, id).state === state) x += toward(s, party) * TRAIL.homeState;
  }
  return x;
}

/** Points toward the right party a bloc gets from the running mates' appeal. */
export function mateBlocSwing(s: GameState, blocId: string): number {
  let x = 0;
  for (const [party, id] of Object.entries(s.campaign.runningMates ?? {})) x += toward(s, party) * (mateProfile(s, id).blocs?.[blocId] ?? 0);
  return x;
}

// ── Managers ───────────────────────────────────────────────────────

export function managerOf(s: GameState, partyId: string): ManagerStyle | undefined {
  return s.campaign.managers?.[partyId];
}

export function hireManager(s: GameState, partyId: string, style: ManagerStyle): void {
  s.campaign.managers[partyId] = style;
  if (partyId === s.meta.playerPartyId) log(s, 'campaign', `You hire ${MANAGER[style].label.toLowerCase()} to run the campaign. ${MANAGER[style].text}`, { tags: ['campaign', 'manager'] });
}

// ── Conventions ────────────────────────────────────────────────────

export function applyConvention(s: GameState, choice: 'unity' | 'base' | 'middle'): void {
  const me = s.meta.playerPartyId;
  const extra = managerOf(s, me) === 'message' ? 1 : 0;
  const blocs = getPack(s.meta.countryId).blocs ?? [];
  const rightIsMe = me === rightParty(s);
  // A party's base: the blocs that lean hardest its way.
  const base = blocs.filter((b) => (rightIsMe ? b.baseRight >= 60 : b.baseRight <= 42)).map((b) => b.id);
  const swing = blocs.filter((b) => b.baseRight > 42 && b.baseRight < 60).map((b) => b.id);
  const favour = (ids: string[], pts: number) => {
    const el = s.electorate;
    if (!el) return;
    for (const id of ids) if (el.favour[id] !== undefined) el.favour[id] = clamp(-6, 6, (el.favour[id] ?? 0) + toward(s, me) * pts);
  };
  const floorFight = s.stats.leadershipSecurity < 40;
  let pts = 2.5;
  if (choice === 'unity') {
    for (const f of Object.values(s.factions)) if (f.partyId === me) f.mood = clamp(-1, 1, f.mood + 0.15);
    log(s, 'campaign', 'Your convention is a show of unity: every wing gets a prime-time slot, and the old rivals hold hands on the stage.', { tags: ['campaign', 'convention'] });
  } else if (choice === 'base') {
    pts = 2;
    favour(base, 1.5);
    log(s, 'campaign', 'Your convention speaks to the faithful. The hall roars; the swing voters at home change the channel.', { tags: ['campaign', 'convention'] });
  } else {
    pts = 3;
    favour(swing, 1);
    const hard = Object.values(s.factions).filter((f) => f.partyId === me).sort((a, b) => Math.abs(b.ideology) - Math.abs(a.ideology))[0];
    if (hard) hard.mood = clamp(-1, 1, hard.mood - 0.1);
    log(s, 'campaign', 'Your convention reaches for the middle: moderate speakers, soft music, no red meat. The activists grumble in the corridors.', { tags: ['campaign', 'convention'] });
  }
  if (floorFight) {
    pts /= 2;
    log(s, 'campaign', 'A floor fight over the platform runs into prime time. Half the bounce is lost to the shouting.', { tags: ['campaign', 'convention'] });
  }
  addBounce(s, me, pts + extra, TRAIL.conventionDays, 'convention');
}

// ── Debates ────────────────────────────────────────────────────────

function trustFor(s: GameState, partyId: string, issue: string): number {
  const row = issueTable(s).find((i) => i.id === issue);
  return (row?.trust ?? 0) * toward(s, partyId);
}

function vulnerability(s: GameState, id: string): number {
  return clamp(0, 1, Object.values(s.scandals).filter((x) => x.subjectId === id && x.stage !== 'resolved').reduce((a, x) => a + x.heat * x.severity, 0) / 80);
}

function pickTopics(s: GameState, n: number, r: Rng): string[] {
  const table = issueTable(s);
  const out: string[] = [];
  const pool = table.slice(0, 6);
  while (out.length < n && pool.length) {
    const pick = r.weighted(pool, (x) => x.salience);
    if (!pick) break;
    out.push(pick.id);
    pool.splice(pool.indexOf(pick), 1);
  }
  return out;
}

function question(s: GameState, issue: string, r: Rng): string {
  const qs = getPack(s.meta.countryId).trail?.questions[issue] ?? [];
  return qs.length ? r.pick(qs) : 'What would you do about it?';
}

/** How one answer lands, and the opponent's reply. */
function scoreRound(s: GameState, d: Debate, approach: DebateApproach, issue: string, r: Rng): { mine: number; theirs: number } {
  const [meId, themId] = d.speakers;
  const me = s.characters[meId];
  const them = s.characters[themId];
  const myParty = me?.partyId ?? s.meta.playerPartyId;
  const theirParty = them?.partyId ?? otherOf(s, myParty);
  const t = me?.traits;
  const msg = (p: string) => (managerOf(s, p) === 'message' ? 0.35 : 0);
  const myTrust = trustFor(s, myParty, issue);
  let mine: number;
  if (approach === 'record') mine = 1 + 2.2 * myTrust + ((t?.competence ?? 0.5) - 0.5) * 1.5 + r.normal(0, 0.6);
  else if (approach === 'attack') mine = 0.8 + 1.8 * (vulnerability(s, themId) + Math.max(0, myTrust) * 0.8) - ((t?.temper ?? 0.5) - 0.5) + r.normal(0, 0.9);
  else if (approach === 'pivot') {
    const best = issueTable(s).map((i) => trustFor(s, myParty, i.id)).sort((a, b) => b - a)[0] ?? 0;
    mine = 0.9 + 1.6 * best + r.normal(0, 0.4);
  } else mine = 0.4 + ((t?.vanity ?? 0.5) - 0.5) * 0.6 + r.normal(0, 1.7);
  mine += msg(myParty);
  const theirs = 1 + ((them?.traits.competence ?? 0.5) - 0.5) * 1.5 + 1.8 * trustFor(s, theirParty, issue) + r.normal(0, 0.8) + msg(theirParty);
  return { mine, theirs };
}

const LINES: Record<DebateApproach, [good: string, bad: string]> = {
  record: ['You walk through what you did with numbers the moderator cannot interrupt.', 'You reach for a statistic and get it wrong. The fact-checkers are typing before you finish.'],
  attack: ['You turn to {them} and list what they would rather not discuss. The room goes quiet in the right way.', 'The attack lands on you instead. {them} smiles and lets you finish.'],
  pivot: ['You thank the moderator and talk about what you came to talk about. Nobody remembers the question.', 'You dodge so obviously that the moderator asks again, slower.'],
  zinger: ['One line, eleven words, and it will lead every broadcast tomorrow.', 'The line you rehearsed for a week lands to silence, then to laughter at you.'],
};

function roundText(s: GameState, d: Debate, approach: DebateApproach, mine: number, theirs: number): string {
  const them = s.characters[d.speakers[1]]?.name ?? 'your opponent';
  const line = LINES[approach][mine >= theirs ? 0 : 1].replace('{them}', them);
  const reply = theirs > mine + 0.8 ? `${them} is crisp and specific in reply.` : theirs < mine - 0.8 ? `${them} stumbles through the answer.` : `${them} gives a steady answer.`;
  return `${line} ${reply}`;
}

/** Opens a debate for the player to answer, round by round. */
export function startDebate(s: GameState, label: string, speakers: [string, string], r: Rng): Debate {
  const topics = pickTopics(s, 3, r);
  const d: Debate = {
    label,
    date: s.meta.date,
    speakers,
    rounds: topics.map((issue) => ({ issue, question: question(s, issue, r), approach: null, mine: 0, theirs: 0, text: '' })),
    round: 0,
    result: null,
  };
  s.campaign.debate = d;
  log(s, 'campaign', `${label} tonight. ${s.characters[speakers[1]]?.name ?? 'Your opponent'} is across the stage.`, { tags: ['campaign', 'debate'] });
  return d;
}

function finish(s: GameState, d: Debate, playerSide: boolean): void {
  const margin = d.rounds.reduce((a, x) => a + (x.mine - x.theirs), 0);
  const snap = Math.round(clamp(22, 78, 50 + margin * 7));
  d.result = { margin, snap };
  const myParty = s.characters[d.speakers[0]]?.partyId ?? s.meta.playerPartyId;
  const pts = clamp(-2.5, 2.5, margin * 0.8) * (d.label.includes('ice') ? 0.3 : 1);
  if (pts >= 0) addBounce(s, myParty, pts, TRAIL.debateDays, 'debate');
  else addBounce(s, otherOf(s, myParty), -pts, TRAIL.debateDays, 'debate');
  s.campaign.debates.push(d);
  if (s.campaign.debate === d) s.campaign.debate = null;
  const name = s.characters[d.speakers[0]]?.name ?? 'Your side';
  log(s, 'campaign', playerSide ? `${d.label}: snap polls say ${snap}% thought you won.` : `${d.label}: snap polls give ${name} ${snap}%.`, { tags: ['campaign', 'debate', 'result'] });
  if (playerSide && snap >= 60) addStat(s, 'leadershipSecurity', 2);
  if (playerSide && snap <= 40) addStat(s, 'leadershipSecurity', -2);
}

/** The player answers the current round. Returns an error message, or null. */
export function answerDebate(s: GameState, approach: DebateApproach, r: Rng): string | null {
  const d = s.campaign.debate;
  if (!d) return 'There is no debate tonight.';
  const round = d.rounds[d.round];
  if (!round) return 'The debate is over.';
  const { mine, theirs } = scoreRound(s, d, approach, round.issue, r);
  Object.assign(round, { approach, mine, theirs, text: roundText(s, d, approach, mine, theirs) } satisfies Partial<DebateRound>);
  if (approach === 'pivot') {
    const best = issueTable(s).map((i) => ({ id: i.id, t: trustFor(s, s.meta.playerPartyId, i.id) })).sort((a, b) => b.t - a.t)[0];
    if (best) bumpSalience(s, best.id, 4);
  }
  d.round += 1;
  if (d.round >= d.rounds.length) finish(s, d, true);
  return null;
}

/** A debate the player is not on stage for: both sides answer on their record. */
export function autoDebate(s: GameState, label: string, speakers: [string, string], r: Rng): void {
  const d = startDebate(s, label, speakers, r);
  s.campaign.debate = null;
  for (const round of d.rounds) {
    const { mine, theirs } = scoreRound(s, d, 'record', round.issue, r);
    Object.assign(round, { approach: 'record', mine, theirs, text: '' });
  }
  d.round = d.rounds.length;
  finish(s, d, false);
}

// ── The calendar ───────────────────────────────────────────────────

function aiMate(s: GameState, partyId: string, r: Rng): void {
  if (s.campaign.runningMates[partyId] || !s.campaign.nominees[partyId]) return;
  const pick = mateShortlist(s, partyId)[0];
  if (pick) pickRunningMate(s, partyId, pick.id, r);
}

/** Daily, in presidential years: tickets, managers, conventions, debates, and seating the new deputy. */
export function tickTrail(s: GameState, r: Rng, interrupts: Interrupt[]): void {
  const pack = getPack(s.meta.countryId);
  const trail = pack.trail;
  const c = s.campaign;
  c.bounces = (c.bounces ?? []).filter((b) => s.meta.day - b.day < b.days);
  if (s.meta.date.slice(5) === pack.inauguration) seatIncomingDeputy(s);
  if (!trail || c.nextElection.kind !== 'presidential' || !c.nextElection.date.startsWith(s.meta.date.slice(0, 4))) return;
  const me = s.meta.playerPartyId;
  const ai = otherOf(s, me);
  const md = s.meta.date.slice(5);

  // The computer's side sorts itself out once it has a nominee.
  if (c.nominees[ai]) {
    if (!c.managers[ai]) c.managers[ai] = r.pick(['data', 'field', 'message'] as ManagerStyle[]);
    if (md >= trail.conventions.outParty) aiMate(s, ai, r);
  }
  // An incumbent keeps the deputy on the ticket unless they choose otherwise.
  const myNominee = c.nominees[me];
  if (myNominee === s.meta.playerId && !c.runningMates[me]) {
    const vp = deputyPost(s) ? holder(s, deputyPost(s)!) : undefined;
    if (vp && vp.partyId === me && s.meta.role === 'head') c.runningMates[me] = vp.id;
    else if (!s.flags['trail:askedMate']) {
      s.flags['trail:askedMate'] = true;
      interrupts.push({ kind: 'election', refId: null, text: 'Choose a running mate in the Campaign room.' });
      log(s, 'campaign', 'The nomination is yours. Now you need a running mate: the shortlist is in the Campaign room.', { tags: ['campaign', 'ticket'] });
    }
  }

  const governing = Object.values(s.parties).find((p) => p.inGovernment)?.id;
  for (const party of [me, ai]) {
    const day = party === governing ? trail.conventions.inParty : trail.conventions.outParty;
    if (md !== day || !c.nominees[party]) continue;
    if (!c.runningMates[party]) {
      if (party === me && c.nominees[me] === s.meta.playerId) {
        const pick = mateShortlist(s, me)[0];
        if (pick) {
          pickRunningMate(s, me, pick.id, r);
          log(s, 'campaign', `With no choice made, the party names ${pick.name} for you on the eve of the convention.`, { tags: ['campaign', 'ticket'] });
        }
      } else aiMate(s, party, r);
    }
    if (party === me && c.nominees[me] === s.meta.playerId) {
      s.flags['trail:conventionHeld'] = true;
      scheduleItem(s, [1, 1], { storylet: 'convention' }, {}, r);
    } else {
      addBounce(s, party, 2.5 + (managerOf(s, party) === 'message' ? 1 : 0), TRAIL.conventionDays, 'convention');
      log(s, 'campaign', `The ${s.parties[party]?.shortName ?? party} convention opens. Expect a bounce.`, { tags: ['campaign', 'convention'] });
    }
  }

  for (const def of trail.debates) {
    if (md !== def.monthDay) continue;
    const speakers: [string, string] | null = def.deputies
      ? c.runningMates[me] && c.runningMates[ai]
        ? [c.runningMates[me]!, c.runningMates[ai]!]
        : null
      : c.nominees[me] && c.nominees[ai]
        ? [c.nominees[me]!, c.nominees[ai]!]
        : null;
    if (!speakers) continue;
    if (!def.deputies && speakers[0] === s.meta.playerId) {
      startDebate(s, def.label, speakers, r);
      interrupts.push({ kind: 'election', refId: null, text: `${def.label} tonight. Answer in the Campaign room.` });
    } else autoDebate(s, def.label, speakers, r);
  }
}

/** After a presidential election, the winner's running mate is the deputy on inauguration day. */
export function rememberIncomingDeputy(s: GameState, winner: string | null): void {
  const mate = winner ? s.campaign.runningMates[winner] : undefined;
  if (mate) s.flags['trail:incomingDeputy'] = mate;
  delete s.flags['trail:askedMate'];
  delete s.flags['trail:conventionHeld'];
}

function seatIncomingDeputy(s: GameState): void {
  const id = s.flags['trail:incomingDeputy'];
  const post = deputyPost(s);
  if (typeof id !== 'string' || !post) return;
  delete s.flags['trail:incomingDeputy'];
  const c = s.characters[id];
  if (!c || c.status !== 'active') return;
  const old = holder(s, post);
  if (old && old.id !== c.id) {
    old.post = null;
    old.title = `Former ${post}`;
  }
  c.post = post;
  c.title = post;
  if (c.kind === 'legislator' || c.kind === 'partyFigure') c.kind = 'minister';
  log(s, 'succession', `${c.name} is sworn in as ${post}.`, { tags: ['succession', 'deputy'], refs: [c.id] });
}

export type { Bounce };
