import type { Character, Goal, MemoryKind, ScandalStage } from '../engine';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function parts(iso: string) {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { y, m, d, wd };
}

export function longDate(iso: string): string {
  const { y, m, d, wd } = parts(iso);
  return `${DAYS[wd]} ${d} ${MONTHS[m - 1]} ${y}`;
}

export function shortDate(iso: string): string {
  const { m, d, wd } = parts(iso);
  return `${DAYS[wd]!.slice(0, 3)} ${d} ${MONTHS[m - 1]!.slice(0, 3)}`;
}

export function money(bn: number): string {
  const sign = bn < 0 ? '−' : '';
  const a = Math.abs(bn);
  return a >= 1000 ? `${sign}$${(a / 1000).toFixed(2)}tn` : `${sign}$${Math.round(a)}bn`;
}

export function signed(n: number, digits = 2): string {
  const s = n.toFixed(digits);
  return n > 0 ? `+${s}` : n < 0 ? `−${s.slice(1)}` : s;
}

export const MEMORY_LABEL: Record<MemoryKind, string> = {
  complimented: 'Praised',
  favour: 'Did them a favour',
  promoted: 'Promoted',
  promiseKept: 'Kept a promise',
  insulted: 'Insulted',
  threatened: 'Threatened',
  humiliated: 'Humiliated',
  promiseBroken: 'Broke a promise',
  sacked: 'Fired',
  betrayed: 'Betrayed',
};

export const GOAL_LABEL: Record<Goal['kind'], string> = {
  loyal: 'Stay loyal',
  getPost: 'Get a post',
  protectSeat: 'Keep the seat',
  becomeLeader: 'Become leader',
  expose: 'Expose you',
  profit: 'Make money',
  influence: 'Buy influence',
};

export const KIND_LABEL: Record<Character['kind'], string> = {
  player: 'You',
  minister: 'Cabinet and leadership',
  legislator: 'Legislators',
  partyFigure: 'Party figures',
  journalist: 'Press',
  official: 'Officials',
  donor: 'Donors',
  activist: 'Organisers',
  tycoon: 'Tycoons',
  officer: 'Military',
  personality: 'Media and culture',
  athlete: 'Sport',
  judge: 'The Court',
  foreignLeader: 'Foreign leaders',
};

export const STAGES: ScandalStage[] = ['rumour', 'story', 'investigation', 'hearings', 'resolved'];
export const STAGE_LABEL: Record<ScandalStage, string> = {
  rumour: 'Rumour',
  story: 'Story',
  investigation: 'Investigation',
  hearings: 'Hearings',
  resolved: 'Closed',
};

export const ENDING_LABEL: Record<string, string> = {
  removedByParty: 'Removed by your own party',
  termLimit: 'Term limit reached',
  deposed: 'Deposed by the army',
  overthrown: 'Overthrown by the people',
  crushed: 'Uprising crushed; you are in prison',
  exiled: 'Uprising failed; you are in exile',
  lostReelection: 'Defeated for re-election',
  lostGeneral: 'Lost the general election',
  lostPrimary: 'Lost the nomination',
  removedFromOffice: 'Impeached, convicted and removed',
  removed25th: 'Removed under the 25th Amendment',
  resigned: 'Resigned the presidency',
  stoodAside: 'Stood aside under the 25th Amendment',
};
