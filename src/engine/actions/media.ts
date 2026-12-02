/** Media actions: speeches and planned leaks. */
import { addStat } from '../effects';
import { addFact } from '../facts';
import { log } from '../log';
import { breakScandal } from '../scandals';
import { registerAction } from './registry';

export function registerMediaActions(): void {
  registerAction({
    id: 'speech',
    label: 'Give a speech',
    cooldown: 7,
    roles: '*',
    cost: () => ({ ap: 2, pc: 0 }),
    resolve: (s, _p, r) => {
      const recent = s.history.filter((e) => e.tags.includes('speech') && s.meta.day - e.day < 7).length;
      const gain = r.range(0.5, 2) / Math.pow(2, recent);
      addStat(s, 'approval', gain);
      log(s, 'action', recent ? 'Another speech. The coverage is thinner this time.' : 'You give a speech. It plays well.', {
        tags: ['action', 'speech'],
      });
    },
  });

  registerAction<{ factId?: string }>({
    id: 'leakFact',
    label: 'Leak something to the press',
    roles: '*',
    cost: () => ({ ap: 2, pc: 0 }),
    validate: (s, p) => {
      const f = typeof p.factId === 'string' ? s.facts[p.factId] : undefined;
      if (!f || !f.knownBy.includes(s.meta.playerId)) return 'You have nothing on that.';
      if (f.public) return 'It is already out.';
      return null;
    },
    resolve: (s, p, r) => {
      const f = s.facts[p.factId as string]!;
      const journalists = Object.values(s.characters).filter((c) => c.kind === 'journalist' && c.status === 'active');
      const j = journalists.length ? r.pick(journalists) : undefined;
      breakScandal(s, f, r, s.meta.playerId);
      addFact(s, {
        subjectId: s.meta.playerId,
        kind: 'leaker',
        summary: `who leaked ${f.summary}`,
        severity: 0.3,
        evidence: 0.3,
        knownBy: j ? [j.id] : [],
        implicates: [s.meta.playerId],
      });
    },
  });
}
