/**
 * Who holds the presidency, who is next, and what happens when the office
 * falls vacant: death, resignation, removal or a declaration of inability.
 * Also moves the Speaker's gavel and the Senate's pro tem chair when the
 * chambers change hands, and ages the people whose age matters.
 */
import { log } from './log';
import { getPack } from './pack';
import type { Rng } from './rng';
import type { Character, GameState } from './types';

export function holder(s: GameState, post: string): Character | undefined {
  return Object.values(s.characters).find((c) => c.status === 'active' && c.post === post);
}

export function successionPosts(s: GameState): string[] {
  return getPack(s.meta.countryId).succession ?? [];
}

export function deputyPost(s: GameState): string | null {
  return successionPosts(s)[0] ?? null;
}

export function deputy(s: GameState): Character | undefined {
  const post = deputyPost(s);
  return post ? holder(s, post) : undefined;
}

/** The sitting head of government's character id. */
export function presidentId(s: GameState): string | null {
  if (s.meta.role === 'head') return s.meta.playerId;
  const pack = getPack(s.meta.countryId);
  const sitting = holder(s, pack.offices.head);
  if (sitting) return sitting.id;
  const gov = Object.values(s.parties).find((p) => p.inGovernment)?.id;
  return pack.people.find((p) => p.leaderOf === gov)?.id ?? null;
}

/** The order of succession today: each post with whoever holds it, if anyone. */
export function lineOfSuccession(s: GameState): { post: string; id: string | null }[] {
  return successionPosts(s).map((post) => ({ post, id: holder(s, post)?.id ?? null }));
}

/** Rough annual chance of dying at a given age, for people whose age is tracked. */
export function annualMortality(age: number): number {
  return Math.min(0.5, 0.004 * Math.exp((age - 60) / 9.5));
}

export type VacancyReason = 'death' | 'removal' | 'resignation' | 'incapacity';

const VACANCY_TEXT: Record<VacancyReason, string> = {
  death: 'dies in office',
  removal: 'is removed from office',
  resignation: 'resigns the presidency',
  incapacity: 'is declared unable to discharge the powers and duties of the office',
};

/**
 * The head of government leaves office and the next in line is sworn in.
 * Returns the new head's id. When the player is the one leaving, the run is
 * over; the caller ends it, and this only records who came after.
 */
export function succeed(s: GameState, reason: VacancyReason): string | null {
  const pack = getPack(s.meta.countryId);
  const oldId = presidentId(s);
  const old = oldId ? s.characters[oldId] : undefined;
  if (old) {
    old.post = null;
    if (reason === 'death') old.status = 'dead';
    else {
      old.title = 'Former President';
      if (old.id !== s.meta.playerId) old.status = 'retired';
    }
  }
  const next = lineOfSuccession(s)
    .map((x) => (x.id ? s.characters[x.id] : undefined))
    .find((c): c is Character => c !== undefined && c.id !== oldId && c.id !== s.meta.playerId);
  log(s, 'succession', `${old?.name ?? 'The President'} ${VACANCY_TEXT[reason]}.`, { tags: ['succession', reason], refs: old ? [old.id] : [] });
  if (!next) return null;
  const was = next.post;
  next.post = pack.offices.head;
  next.title = pack.offices.head;
  s.flags['head:since'] = s.meta.date;
  log(s, 'succession', `${next.name}, until now ${was}, takes the oath of office as ${pack.offices.head}.`, { tags: ['succession', 'oath'], refs: [next.id] });
  if (was === deputyPost(s) && old?.id !== s.meta.playerId) fillDeputy(s);
  return next.id;
}

/** A governing party run by the computer names and confirms a new deputy. */
export function fillDeputy(s: GameState): Character | null {
  const post = deputyPost(s);
  if (!post || holder(s, post)) return null;
  const gov = Object.values(s.parties).find((p) => p.inGovernment)?.id;
  const head = presidentId(s);
  const taken = new Set(successionPosts(s));
  const pick = Object.values(s.characters)
    .filter(
      (c) =>
        c.status === 'active' &&
        c.partyId === gov &&
        c.id !== head &&
        c.id !== s.meta.playerId &&
        (c.kind === 'partyFigure' || c.kind === 'minister' || c.kind === 'legislator') &&
        c.title !== 'Former President' &&
        !(c.post && taken.has(c.post)),
    )
    .sort((a, b) => b.traits.competence + b.traits.loyalty - (a.traits.competence + a.traits.loyalty))[0];
  if (!pick) return null;
  pick.post = post;
  pick.title = post;
  pick.kind = pick.kind === 'legislator' ? 'minister' : pick.kind;
  log(s, 'succession', `Congress confirms ${pick.name} as ${post}.`, { tags: ['succession', 'deputy'], refs: [pick.id] });
  return pick;
}

/** After an election, the gavel and the pro tem chair follow the majorities. */
export function rotateChamberLeaders(s: GameState): void {
  const pack = getPack(s.meta.countryId);
  const majority = (chamberId: string) => {
    const ch = s.legislature.chambers.find((c) => c.id === chamberId);
    if (!ch) return null;
    return Object.entries(ch.byParty).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  };
  const houseMaj = majority(pack.congress.lowerChamber);
  const speaker = holder(s, 'Speaker of the House');
  const minority = holder(s, 'House Minority Leader');
  if (houseMaj && speaker && minority && speaker.partyId !== houseMaj && minority.partyId === houseMaj) {
    speaker.post = 'House Minority Leader';
    speaker.title = 'House Minority Leader';
    minority.post = 'Speaker of the House';
    minority.title = 'Speaker of the House';
    log(s, 'congress', `${minority.name} takes the Speaker's gavel from ${speaker.name}.`, { tags: ['congress', 'speaker'], refs: [minority.id, speaker.id] });
  }
  const senateMaj = majority(pack.congress.filibusterChamber);
  const protem = holder(s, 'President pro tempore of the Senate');
  if (senateMaj && protem && protem.partyId !== senateMaj) {
    const heir = Object.values(s.characters)
      .filter((c) => c.status === 'active' && c.partyId === senateMaj && c.id !== s.meta.playerId && c.kind === 'legislator' && /Senat/.test(c.title))
      .sort((a, b) => (b.age ?? 60) - (a.age ?? 60))[0];
    protem.post = null;
    protem.title = 'Senator';
    if (heir) {
      heir.post = 'President pro tempore of the Senate';
      log(s, 'congress', `${heir.name} becomes President pro tempore of the Senate.`, { tags: ['congress', 'protem'], refs: [heir.id] });
    }
  }
}

/** Monthly: birthdays in January, and the chance that a computer-run head of government dies in office. */
export function tickSuccessionMonthly(s: GameState, r: Rng): void {
  if (s.meta.date.slice(5, 7) === '01') {
    for (const c of Object.values(s.characters)) if (c.age !== undefined && c.status === 'active') c.age += 1;
  }
  if (s.meta.role === 'head' || !successionPosts(s).length) return;
  const id = presidentId(s);
  const p = id ? s.characters[id] : undefined;
  if (p && p.age !== undefined && r.chance(annualMortality(p.age) / 12)) succeed(s, 'death');
  if (!deputy(s) && Object.values(s.parties).some((x) => x.inGovernment && x.id !== s.meta.playerPartyId)) fillDeputy(s);
}
