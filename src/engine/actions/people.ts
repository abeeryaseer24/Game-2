/** Actions on people: praise, rebuke, promise, sack. */
import { addStat } from '../effects';
import { newId } from '../ids';
import { log } from '../log';
import { remember } from '../memory';
import type { GameState } from '../types';
import { playerPartyId, registerAction, target, targetError } from './registry';

export function registerPeopleActions(): void {
  registerAction<{ targetId?: string }>({
    id: 'praise',
    label: 'Praise someone',
    cooldown: 7,
    roles: '*',
    cost: () => ({ ap: 1, pc: 0 }),
    validate: (s, p) => targetError(s, p),
    resolve: (s, p) => {
      const t = target(s, p);
      remember(t, s.meta.playerId, 'complimented', s.meta.day);
      log(s, 'action', `You speak warmly of ${t.name}.`, { tags: ['action', 'praise'], refs: [t.id] });
    },
  });

  registerAction<{ targetId?: string; publicly?: boolean }>({
    id: 'rebuke',
    label: 'Rebuke someone',
    cooldown: 3,
    roles: '*',
    cost: () => ({ ap: 1, pc: 0 }),
    validate: (s, p) => targetError(s, p),
    resolve: (s, p) => {
      const t = target(s, p);
      if (p.publicly) {
        remember(t, s.meta.playerId, 'humiliated', s.meta.day);
        addStat(s, 'leadershipSecurity', 1);
        log(s, 'action', `You dress down ${t.name} in public.`, { tags: ['action', 'rebuke', 'public'], refs: [t.id] });
      } else {
        remember(t, s.meta.playerId, 'insulted', s.meta.day);
        log(s, 'action', `You have sharp words with ${t.name} in private.`, { tags: ['action', 'rebuke'], refs: [t.id] });
      }
    },
  });

  registerAction<{ targetId?: string; key?: string; dueInDays?: number }>({
    id: 'promise',
    label: 'Make a promise',
    roles: '*',
    cost: () => ({ ap: 1, pc: 0 }),
    validate: (s, p) => {
      if (typeof p.key !== 'string' || !p.key) return 'Say what you are promising.';
      if (typeof p.dueInDays !== 'number' || p.dueInDays < 1) return 'Say when it will be done.';
      return targetError(s, p);
    },
    resolve: (s, p) => {
      const t = target(s, p);
      remember(t, s.meta.playerId, 'favour', s.meta.day, 0.5);
      s.promises.push({ id: newId(s, 'promise'), to: t.id, key: p.key as string, dueDay: s.meta.day + (p.dueInDays as number), fulfilled: false });
      log(s, 'action', `You give ${t.name} your word: ${p.key}.`, { tags: ['action', 'promise'], refs: [t.id] });
    },
  });

  registerAction<{ promiseId?: string }>({
    id: 'keepPromise',
    label: 'Keep a promise',
    roles: '*',
    cost: () => ({ ap: 2, pc: 3 }),
    validate: (s, p) => {
      const pr = s.promises.find((x) => x.id === p.promiseId);
      if (!pr) return 'No such promise.';
      if (pr.fulfilled) return 'Already done.';
      return null;
    },
    resolve: (s, p) => {
      const pr = s.promises.find((x) => x.id === p.promiseId)!;
      pr.fulfilled = true;
      log(s, 'action', `You deliver on your word: ${pr.key}.`, { tags: ['action', 'promise'], refs: [pr.to] });
    },
  });

  registerAction<{ targetId?: string; post?: string }>({
    id: 'appoint',
    label: 'Appoint someone to a post',
    roles: '*',
    cost: () => ({ ap: 1, pc: 2 }),
    validate: (s, p) => {
      const err = targetError(s, p);
      if (err) return err;
      const t = target(s, p);
      if (t.partyId !== playerPartyId(s)) return `${t.name} is not in your party.`;
      if (t.post) return `${t.name} already holds a post.`;
      if (typeof p.post !== 'string' || !p.post) return 'Choose a post.';
      const taken = Object.values(s.characters).some((c) => c.post === p.post && c.status === 'active');
      return taken ? 'That post is already filled.' : null;
    },
    resolve: (s, p) => {
      const t = target(s, p);
      t.kind = 'minister';
      t.post = p.post as string;
      t.title = p.post as string;
      remember(t, s.meta.playerId, 'promoted', s.meta.day);
      for (const c of Object.values(s.characters)) {
        if (c.id !== t.id && c.partyId === t.partyId && c.status === 'active' && c.goal.kind === 'getPost') remember(c, s.meta.playerId, 'insulted', s.meta.day, 0.3);
      }
      log(s, 'action', `${t.name} is appointed ${t.post}. Some colleagues who wanted the job are less pleased.`, { tags: ['action', 'appoint'], refs: [t.id] });
    },
  });

  registerAction<{ targetId?: string }>({
    id: 'sack',
    label: 'Sack a minister',
    roles: '*',
    cost: () => ({ ap: 2, pc: 5 }),
    validate: (s, p) => {
      const err = targetError(s, p);
      if (err) return err;
      const t = target(s, p);
      if (t.kind !== 'minister' || !t.post || t.partyId !== playerPartyId(s)) return `${t.name} holds no post you can take away.`;
      return null;
    },
    resolve: (s, p) => {
      const t = target(s, p);
      const post = t.post;
      remember(t, s.meta.playerId, 'sacked', s.meta.day);
      t.status = 'retired';
      t.post = null;
      const faction = t.factionId ? s.factions[t.factionId] : undefined;
      if (faction) {
        faction.mood = Math.max(-1, faction.mood - 0.15);
        for (const c of Object.values(s.characters)) {
          if (c.factionId === faction.id && c.id !== t.id && c.status === 'active') remember(c, s.meta.playerId, 'insulted', s.meta.day, 0.5);
        }
      }
      log(s, 'action', `${t.name} is relieved of ${post}.`, { tags: ['action', 'sack'], refs: [t.id] });
    },
  });
}

/** Daily: promises past due are judged kept or broken. */
export function checkPromises(s: GameState): void {
  const due = s.promises.filter((pr) => pr.dueDay <= s.meta.day);
  if (due.length === 0) return;
  s.promises = s.promises.filter((pr) => pr.dueDay > s.meta.day);
  for (const pr of due) {
    const c = s.characters[pr.to];
    if (!c) continue;
    remember(c, s.meta.playerId, pr.fulfilled ? 'promiseKept' : 'promiseBroken', s.meta.day);
    if (!pr.fulfilled) log(s, 'promise', `${c.name} notes that you did not keep your word: ${pr.key}.`, { tags: ['promise', 'broken'], refs: [c.id] });
  }
}
