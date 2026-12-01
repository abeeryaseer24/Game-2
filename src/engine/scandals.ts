/**
 * Scandal lifecycle: rumour → story → investigation → hearings → resolved.
 * Cover-ups buy time now and create new facts that make things far worse if
 * they leak: the compounding.
 */
import { addStat } from './effects';
import { addFact } from './facts';
import { newId } from './ids';
import { log } from './log';
import { scheduleItem } from './queue';
import type { Rng } from './rng';
import type { Fact, GameState, Scandal } from './types';

export const SCANDAL = {
  dailyDecay: 0.97,
  feed: 1.5,
  investigationEvidencePerDay: 0.005,
  fizzleHeat: 8,
  staleDays: 120,
  staleHeat: 20,
  coverUpCool: 25,
  compoundHeat: 35,
  compoundEvidence: 0.2,
} as const;

const min1 = (x: number) => Math.min(1, x);

export function isOpen(sc: Scandal): boolean {
  return sc.stage !== 'resolved';
}

export function breakScandal(s: GameState, fact: Fact, _r: Rng, leakerId: string | null = null): Scandal {
  fact.public = true;
  const linked = fact.linkedScandalId ? s.scandals[fact.linkedScandalId] : undefined;
  if (linked && isOpen(linked)) {
    linked.heat += SCANDAL.compoundHeat;
    linked.evidence = min1(linked.evidence + SCANDAL.compoundEvidence);
    log(s, 'scandal', `New revelations deepen the affair over ${linked.title}: ${fact.summary}`, {
      tags: ['scandal', 'compounding'],
      refs: [linked.id, fact.id, fact.subjectId],
    });
    return linked;
  }
  const sc: Scandal = {
    id: newId(s, 'scandal'),
    factId: fact.id,
    subjectId: fact.subjectId,
    title: fact.summary,
    stage: 'rumour',
    heat: 20 + 60 * fact.severity,
    evidence: fact.evidence,
    severity: fact.severity,
    startedDay: s.meta.day,
    stageDay: s.meta.day,
    coverUps: 0,
    outcome: null,
  };
  s.scandals[sc.id] = sc;
  const refs = [sc.id, fact.id, fact.subjectId];
  if (leakerId) refs.push(leakerId);
  log(s, 'scandal', `Story breaks: ${fact.summary}`, { tags: ['scandal', 'broke'], refs });
  return sc;
}

function setStage(s: GameState, sc: Scandal, stage: Scandal['stage'], text: string): void {
  sc.stage = stage;
  sc.stageDay = s.meta.day;
  log(s, 'scandal', text, { tags: ['scandal', stage], refs: [sc.id, sc.subjectId] });
}

function resolve(s: GameState, sc: Scandal, outcome: NonNullable<Scandal['outcome']>): void {
  sc.outcome = outcome;
  const words = { fizzled: 'fades from the news', cleared: 'ends without charges', charged: 'ends in charges' };
  setStage(s, sc, 'resolved', `The affair over ${sc.title} ${words[outcome]}.`);
  if (outcome !== 'charged') return;
  const subject = s.characters[sc.subjectId];
  if (sc.subjectId === s.meta.playerId) {
    addStat(s, 'leadershipSecurity', -30);
    addStat(s, 'stability', -5);
    s.flags[`charged:${sc.id}`] = true;
  } else if (subject && subject.post) {
    log(s, 'resignation', `${subject.name} resigns as ${subject.post}.`, { tags: ['resignation'], refs: [subject.id] });
    subject.status = 'retired';
    subject.post = null;
  }
}

export function tickScandals(s: GameState, _r: Rng): void {
  const player = s.characters[s.meta.playerId];
  for (const sc of Object.values(s.scandals)) {
    if (!isOpen(sc)) continue;
    sc.heat = sc.heat * SCANDAL.dailyDecay + SCANDAL.feed * sc.evidence * sc.severity;
    if (sc.stage === 'investigation') sc.evidence = min1(sc.evidence + SCANDAL.investigationEvidencePerDay);

    const inStage = s.meta.day - sc.stageDay;
    const stale = (sc.stage === 'rumour' || sc.stage === 'story') && inStage > SCANDAL.staleDays && sc.heat < SCANDAL.staleHeat;
    if (sc.heat < SCANDAL.fizzleHeat || stale) {
      resolve(s, sc, 'fizzled');
      continue;
    }
    if (sc.stage === 'rumour' && sc.evidence >= 0.4 && sc.heat >= 30) {
      setStage(s, sc, 'story', `A second source confirms the story about ${sc.title}.`);
    } else if (sc.stage === 'story' && sc.evidence >= 0.6 && sc.heat >= 45) {
      setStage(s, sc, 'investigation', `An investigation opens into ${sc.title}.`);
      if (sc.subjectId === s.meta.playerId && s.meta.role === 'head') scheduleItem(s, [1, 2], { storylet: 'special-counsel' }, {}, _r);
    } else if (sc.stage === 'investigation' && sc.evidence >= 0.8 && inStage >= 30) {
      setStage(s, sc, 'hearings', `Hearings begin on ${sc.title}.`);
    } else if (sc.stage === 'hearings' && inStage >= 60) {
      resolve(s, sc, sc.evidence >= 0.85 ? 'charged' : 'cleared');
      continue;
    }

    const hit = sc.heat * sc.severity * 0.004;
    const subject = s.characters[sc.subjectId];
    if (sc.subjectId === s.meta.playerId) {
      addStat(s, 'approval', -hit);
      addStat(s, 'leadershipSecurity', -hit / 2);
    } else if (subject && player && subject.partyId === player.partyId) {
      addStat(s, 'approval', -hit / 2);
    }
  }
}

export function coverUp(s: GameState, scandalId: string, executorIds: string[], _r: Rng): Fact {
  const sc = s.scandals[scandalId];
  if (!sc || !isOpen(sc)) throw new Error(`no open scandal ${scandalId}`);
  sc.heat = Math.max(0, sc.heat - SCANDAL.coverUpCool);
  sc.coverUps += 1;
  log(s, 'scandal', `The story about ${sc.title} goes quiet.`, { tags: ['scandal', 'coverup'], refs: [sc.id] });
  return addFact(s, {
    subjectId: s.meta.playerId,
    kind: 'coverup',
    summary: `the attempt to bury ${sc.title}`,
    severity: min1(sc.severity + 0.2),
    evidence: 0.5,
    knownBy: executorIds,
    implicates: [s.meta.playerId, ...executorIds],
    linkedScandalId: sc.id,
  });
}
