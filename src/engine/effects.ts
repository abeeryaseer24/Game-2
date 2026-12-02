/** Serializable effects: the one way authored content changes state. */
import { checkCondition, resolveRef, type Cast } from './conditions';
import { applyCounsel, courtReview, nominateJustice } from './agencies';
import { closeCrisis, nudgeResponse, openCrisis } from './crises';
import { ceasefire, nationForCrisis, strike } from './diplomacy';
import { addPolicy } from './economy';
import { changeLine, pressureFed, raiseCeiling } from './finance';
import { applyFiscal } from './fiscal';
import { addFact } from './facts';
import { log } from './log';
import { clamp, remember } from './memory';
import { scheduleItem } from './queue';
import { setRegime } from './regime';
import { applyRemovalChoice } from './removal';
import { bumpSalience } from './electorate';
import { applyConvention } from './trail';
import { renderTemplate } from './templates';
import type { Rng } from './rng';
import type { Effect, GameState, Stats } from './types';

export interface EffectCtx {
  r: Rng;
  cast: Cast;
}

export const STAT_RANGE: Record<keyof Stats, [number, number]> = {
  approval: [0, 100],
  stability: [0, 100],
  leadershipSecurity: [0, 100],
  politicalCapital: [-50, 100],
  ap: [0, 99],
  treasury: [-Infinity, Infinity],
};

export function addStat(s: GameState, stat: keyof Stats, delta: number): void {
  const [lo, hi] = STAT_RANGE[stat];
  s.stats[stat] = clamp(lo, hi, s.stats[stat] + delta);
}

export function applyEffects(s: GameState, effects: readonly Effect[], ctx: EffectCtx): void {
  for (const e of effects) applyEffect(s, e, ctx);
}

function applyEffect(s: GameState, e: Effect, ctx: EffectCtx): void {
  const ref = (r: string) => resolveRef(s, r, ctx.cast);
  if ('world' in e) {
    const id = ref(e.about);
    const n = id ? nationForCrisis(s, id) : undefined;
    if (!n) return;
    if (e.world === 'backDown') {
      n.tension = clamp(0, 100, n.tension - 30);
      addStat(s, 'approval', -1);
      if (n.crisisId) closeCrisis(s, n.crisisId, 'handled');
      n.crisisId = null;
    } else if (e.world === 'hold') {
      addStat(s, 'approval', 0.3);
      if (n.crisisId) nudgeResponse(s, n.crisisId, 0.1);
      n.tension = clamp(0, 100, n.tension + 3);
    } else if (e.world === 'escalate') {
      if (n.crisisId) closeCrisis(s, n.crisisId, 'ended');
      n.crisisId = null;
      strike(s, n, ctx.r);
    } else {
      ceasefire(s, n);
      addStat(s, 'approval', -0.5);
    }
    return;
  }
  if ('stat' in e) return addStat(s, e.stat, e.delta);
  if ('memory' in e) {
    const who = ref(e.who);
    const about = ref(e.about);
    const c = who ? s.characters[who] : undefined;
    if (c && about) remember(c, about, e.memory, s.meta.day, e.scale ?? 1);
    return;
  }
  if ('flag' in e) {
    if (e.set !== undefined) s.flags[e.flag] = e.set;
    if (e.add !== undefined) {
      const cur = s.flags[e.flag];
      s.flags[e.flag] = (typeof cur === 'number' ? cur : 0) + e.add;
    }
    return;
  }
  if ('fact' in e) {
    const resolveAll = (xs: string[]) => xs.map(ref).filter((x): x is string => x !== null);
    const subject = ref(e.fact.subjectId);
    if (!subject) return;
    const f = addFact(s, {
      ...e.fact,
      summary: renderTemplate(e.fact.summary, s, ctx.cast),
      subjectId: subject,
      knownBy: resolveAll(e.fact.knownBy),
      implicates: resolveAll(e.fact.implicates),
    });
    if (e.bindAs) ctx.cast[e.bindAs] = f.id;
    return;
  }
  if ('schedule' in e) {
    const { inDays, storylet, effects, when } = e.schedule;
    scheduleItem(s, inDays, { storylet, effects, when }, { ...ctx.cast }, ctx.r);
    return;
  }
  if ('policy' in e) return addPolicy(s, e.policy);
  if ('faction' in e) {
    const f = s.factions[e.faction];
    if (!f) return;
    if (e.mood !== undefined) f.mood = clamp(-1, 1, f.mood + e.mood);
    if (e.strength !== undefined) f.strength = clamp(0, 1, f.strength + e.strength);
    return;
  }
  if ('status' in e) {
    const id = ref(e.status);
    const c = id ? s.characters[id] : undefined;
    if (c) {
      c.status = e.to;
      if (e.to !== 'active') c.post = null;
    }
    return;
  }
  if ('base' in e) {
    s.powerBases[e.base] = clamp(0, 100, s.powerBases[e.base] + e.delta);
    return;
  }
  if ('crisis' in e) {
    const minister = e.crisis.minister ? ref(e.crisis.minister) : null;
    const c = openCrisis(s, e.crisis, minister && s.characters[minister] ? minister : null, ctx.r);
    if (e.bindAs) ctx.cast[e.bindAs] = c.id;
    return;
  }
  if ('crisisResponse' in e) {
    const id = ref(e.crisisResponse);
    if (id) nudgeResponse(s, id, e.delta);
    return;
  }
  if ('endCrisis' in e) {
    const id = ref(e.endCrisis);
    if (id) closeCrisis(s, id, e.outcome);
    return;
  }
  if ('group' in e) {
    const g = s.campaign.groups[e.group];
    if (g) g.relation = clamp(-1, 1, g.relation + e.relation);
    return;
  }
  if ('review' in e) {
    courtReview(s, e.review);
    return;
  }
  if ('counsel' in e) {
    applyCounsel(s, e.counsel, ctx.r);
    return;
  }
  if ('justice' in e) {
    nominateJustice(s, e.justice, ctx.r);
    return;
  }
  if ('funds' in e) {
    const p = s.meta.playerPartyId;
    s.campaign.funds[p] = (s.campaign.funds[p] ?? 0) + e.funds;
    s.campaign.raised[p] = (s.campaign.raised[p] ?? 0) + e.funds;
    return;
  }
  if ('budget' in e) {
    changeLine(s, e.budget, e.delta);
    return;
  }
  if ('finance' in e) {
    if (e.finance === 'raiseCeiling') raiseCeiling(s, 4000);
    else pressureFed(s, ctx.r);
    return;
  }
  if ('fiscal' in e) {
    applyFiscal(s, e.fiscal, ctx.r);
    return;
  }
  if ('convention' in e) {
    applyConvention(s, e.convention);
    return;
  }
  if ('issue' in e) {
    bumpSalience(s, e.issue, e.salience);
    return;
  }
  if ('removal' in e) {
    applyRemovalChoice(s, e.removal, ctx.r);
    return;
  }
  if ('regime' in e) {
    setRegime(s, e.regime);
    return;
  }
  if ('log' in e) {
    log(s, 'event', renderTemplate(e.log, s, ctx.cast), { tags: e.tags });
    return;
  }
}

export { checkCondition };
