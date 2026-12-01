/**
 * Dark actions. Available to every party and role alike. Each one works now
 * and leaves a fact behind, with witnesses, that can surface years later.
 */
import { addStat } from '../effects';
import { addFact, learn } from '../facts';
import { log } from '../log';
import { remember } from '../memory';
import { scheduleItem } from '../queue';
import { coverUp, isOpen } from '../scandals';
import { findOfficial, playerPartyId, registerAction, target, targetError } from './registry';

export function registerCovertActions(): void {
  registerAction<{ targetId?: string }>({
    id: 'surveil',
    label: 'Put someone under surveillance',
    roles: '*',
    dark: true,
    cost: () => ({ ap: 2, pc: 2 }),
    validate: (s, p) => targetError(s, p),
    resolve: (s, p, r) => {
      const t = target(s, p);
      const official = findOfficial(s);
      const me = s.meta.playerId;
      addFact(s, {
        subjectId: me,
        kind: 'surveillance',
        summary: `the surveillance of ${t.name}`,
        severity: 0.5,
        evidence: 0.6,
        knownBy: official ? [official.id] : [],
        implicates: official ? [me, official.id] : [me],
      });
      const secrets = Object.values(s.facts).filter((f) => f.subjectId === t.id && !f.public && !f.knownBy.includes(me));
      if (secrets.length > 0 && r.chance(0.6)) {
        const found = r.pick(secrets);
        learn(s, found.id, me);
        log(s, 'intel', `The watchers on ${t.name} turn something up: ${found.summary}.`, { tags: ['intel', 'dark'], refs: [t.id, found.id] });
      } else {
        log(s, 'intel', `The watchers on ${t.name} report nothing of use.`, { tags: ['intel', 'dark'], refs: [t.id] });
      }
    },
  });

  registerAction<{ targetId?: string }>({
    id: 'orderArrest',
    label: 'Order an arrest',
    roles: '*',
    dark: true,
    cost: () => ({ ap: 3, pc: 10 }),
    validate: (s, p) => targetError(s, p),
    resolve: (s, p, r) => {
      const t = target(s, p);
      const official = findOfficial(s);
      const me = s.meta.playerId;
      t.status = 'detained';
      t.post = null;
      addStat(s, 'stability', 3);
      addFact(s, {
        subjectId: me,
        kind: 'arrest',
        summary: `the order to detain ${t.name}`,
        severity: 0.8,
        evidence: 0.7,
        knownBy: official ? [official.id] : [],
        implicates: official ? [me, official.id] : [me],
      });
      remember(t, me, 'betrayed', s.meta.day);
      for (const c of Object.values(s.characters)) {
        if (c.partyId && c.partyId === t.partyId && c.id !== t.id && c.status === 'active' && c.id !== me) {
          remember(c, me, 'humiliated', s.meta.day, 0.4);
        }
      }
      scheduleItem(
        s,
        [60, 400],
        { effects: [{ stat: 'stability', delta: -8 }, { log: `Supporters of ${t.name} mark another month of detention with a vigil.`, tags: ['unrest'] }] },
        {},
        r,
      );
      log(s, 'action', `${t.name} is taken into custody.`, { tags: ['action', 'arrest', 'dark'], refs: [t.id] });
    },
  });

  registerAction<{ scandalId?: string; executorId?: string }>({
    id: 'coverUp',
    label: 'Bury a story',
    roles: '*',
    dark: true,
    cost: () => ({ ap: 2, pc: 5 }),
    validate: (s, p) => {
      const sc = typeof p.scandalId === 'string' ? s.scandals[p.scandalId] : undefined;
      if (!sc || !isOpen(sc)) return 'There is no open story to bury.';
      const subject = s.characters[sc.subjectId];
      if (sc.subjectId !== s.meta.playerId && subject?.partyId !== playerPartyId(s)) return 'That story is not yours to bury.';
      return targetError(s, p, 'executorId');
    },
    resolve: (s, p, r) => {
      const executor = target(s, p, 'executorId');
      coverUp(s, p.scandalId as string, [executor.id], r);
    },
  });
}
