/** Legislative actions: bills, whipping, deals, signatures, vetoes, orders and the filibuster. */
import { activeBill, billDef, FILIBUSTER_OFF, governingParty, introduce, isLaw, signOrVeto } from '../congress';
import { agencyHead, appoint, confirmationVote, fireHead, pardon, weaponise } from '../agencies';
import { addStat, applyEffects } from '../effects';
import { addFact } from '../facts';
import { creditParty } from '../electorate';
import { remember } from '../memory';
import { breakScandal } from '../scandals';
import { bump, L } from '../legacy';
import { log } from '../log';
import { getPack } from '../pack';
import { scheduleItem } from '../queue';
import type { GameState } from '../types';
import { registerAction, target, targetError, type Params } from './registry';

function openBill(s: GameState, p: Params): string | null {
  const b = typeof p.billStateId === 'string' ? s.bills[p.billStateId] : undefined;
  if (!b || (b.stage !== 'house' && b.stage !== 'senate')) return 'That bill is not before Congress.';
  return null;
}

export function registerCongressActions(): void {
  registerAction<{ billId?: string }>({
    id: 'introduceBill',
    label: 'Introduce a bill',
    roles: '*',
    cost: () => ({ ap: 2, pc: 2 }),
    validate: (s, p) => {
      const def = typeof p.billId === 'string' ? billDef(s, p.billId) : undefined;
      if (!def) return 'Choose a bill.';
      if (isLaw(s, def.id)) return 'That is already law.';
      if (activeBill(s, def.id)) return 'That bill is already before Congress.';
      if (s.regime.type === 'dictatorship') return 'Congress no longer sits.';
      return null;
    },
    resolve: (s, p) => {
      introduce(s, p.billId as string, s.meta.playerPartyId);
    },
  });

  registerAction<{ billStateId?: string }>({
    id: 'whipVotes',
    label: 'Whip your own side',
    cooldown: 5,
    roles: '*',
    cost: () => ({ ap: 1, pc: 3 }),
    validate: (s, p) => openBill(s, p),
    resolve: (s, p) => {
      const b = s.bills[p.billStateId as string]!;
      b.whip += 1;
      log(s, 'congress', `Your whips work the phones on the ${billDef(s, b.billId)?.title}.`, { tags: ['congress', 'whip'], refs: [b.id] });
    },
  });

  registerAction<{ billStateId?: string }>({
    id: 'cutDeal',
    label: 'Cut a deal across the aisle',
    cooldown: 7,
    roles: '*',
    cost: () => ({ ap: 1, pc: 5 }),
    validate: (s, p) => openBill(s, p),
    resolve: (s, p) => {
      const b = s.bills[p.billStateId as string]!;
      b.deals += 1;
      log(s, 'congress', `A bridge in one district, a base kept open in another: votes change hands on the ${billDef(s, b.billId)?.title}.`, {
        tags: ['congress', 'deal'],
        refs: [b.id],
      });
    },
  });

  registerAction<{ billStateId?: string; sign?: boolean }>({
    id: 'decideBill',
    label: 'Sign or veto a bill',
    cooldown: 0,
    roles: ['head'],
    cost: () => ({ ap: 1, pc: 0 }),
    validate: (s, p) => (typeof p.billStateId === 'string' && s.bills[p.billStateId]?.stage === 'president' ? null : 'Nothing is waiting for your signature.'),
    resolve: (s, p, r) => {
      signOrVeto(s, p.billStateId as string, Boolean(p.sign), r);
    },
  });

  registerAction<{ orderId?: string }>({
    id: 'signOrder',
    label: 'Sign an executive order',
    roles: ['head'],
    cost: () => ({ ap: 2, pc: 2 }),
    validate: (s, p) => {
      const def = getPack(s.meta.countryId).orders.find((o) => o.id === p.orderId);
      if (!def) return 'Choose an order.';
      if (s.orders[def.id] !== undefined) return 'You have already signed it.';
      return null;
    },
    resolve: (s, p, r) => {
      const def = getPack(s.meta.countryId).orders.find((o) => o.id === p.orderId)!;
      s.orders[def.id] = s.meta.day;
      bump(s, L.orders, def.significance * 2);
      applyEffects(s, def.effects, { r, cast: {} });
      creditParty(s, s.meta.playerPartyId, def.issues, def.blocs);
      log(s, 'congress', `You sign an executive order: ${def.title}.`, { tags: ['congress', 'order'] });
      // The courts may strike it down: likelier the more independent they are and the further it reaches.
      const p2 = (s.regime.judicialIndependence / 100) * (0.15 + 0.5 * Math.abs(def.ideology));
      if (r.chance(p2)) {
        scheduleItem(
          s,
          [30, 150],
          {
            effects: [
              { stat: 'approval', delta: -1 },
              { stat: 'leadershipSecurity', delta: -1 },
              { flag: `order:struck:${def.id}`, set: true },
              { flag: L.orders, add: -def.significance * 3 },
              { log: `A federal court strikes down your executive order: ${def.title}.`, tags: ['congress', 'court'] },
            ],
          },
          {},
          r,
        );
      }
    },
  });

  registerAction({
    id: 'endFilibuster',
    label: 'Abolish the filibuster',
    roles: ['head'],
    cost: () => ({ ap: 3, pc: 25 }),
    validate: (s) => {
      if (s.flags[FILIBUSTER_OFF]) return 'The filibuster is already gone.';
      const senate = s.legislature.chambers.find((c) => c.id === getPack(s.meta.countryId).congress.filibusterChamber);
      const gov = governingParty(s);
      if (!senate || !gov || (senate.byParty[gov] ?? 0) <= senate.seats / 2) return 'You need a Senate majority to change its rules.';
      return null;
    },
    resolve: (s) => {
      s.flags[FILIBUSTER_OFF] = true;
      addStat(s, 'stability', -3);
      for (const f of Object.values(s.factions)) if (f.partyId !== s.meta.playerPartyId) f.mood = Math.max(-1, f.mood - 0.2);
      log(s, 'congress', 'The Senate abolishes the filibuster by a simple majority. The other side swears it will remember.', { tags: ['congress', 'filibuster'] });
    },
  });
}

function memberOf(s: GameState, p: Params) {
  return typeof p.memberId === 'string' ? s.legislature.members.find((m) => m.id === p.memberId) : undefined;
}

export function registerMemberActions(): void {
  registerAction<{ billStateId?: string; memberId?: string }>({
    id: 'whipMember',
    label: 'Work on one member',
    roles: '*',
    cost: () => ({ ap: 1, pc: 1 }),
    validate: (s, p) => openBill(s, p) ?? (memberOf(s, p) ? null : 'Choose a member.'),
    resolve: (s, p) => {
      const b = s.bills[p.billStateId as string]!;
      const m = memberOf(s, p)!;
      if (!b.memberWhip.includes(m.id)) b.memberWhip.push(m.id);
      log(s, 'congress', `You spend twenty minutes on the phone with ${m.name} (${m.state}) about the ${billDef(s, b.billId)?.title}.`, { tags: ['congress', 'whip'] });
    },
  });

  registerAction<{ billStateId?: string; memberId?: string }>({
    id: 'memberDeal',
    label: 'Buy a vote with a home-state project',
    roles: '*',
    cost: () => ({ ap: 1, pc: 2 }),
    validate: (s, p) => openBill(s, p) ?? (memberOf(s, p) ? null : 'Choose a member.'),
    resolve: (s, p) => {
      const b = s.bills[p.billStateId as string]!;
      const m = memberOf(s, p)!;
      if (!b.memberDeals.includes(m.id)) b.memberDeals.push(m.id);
      m.grudge = Math.min(1, m.grudge + 0.1);
      addStat(s, 'treasury', -2);
      log(s, 'congress', `A new federal facility is announced for ${m.state}. ${m.name} finds the bill more persuasive than before.`, { tags: ['congress', 'deal'] });
    },
  });

  registerAction<{ memberId?: string }>({
    id: 'leanOnMember',
    label: 'Lean on a member',
    roles: '*',
    cost: () => ({ ap: 1, pc: 1 }),
    validate: (s, p) => {
      const m = memberOf(s, p);
      if (!m) return 'Choose a member.';
      return m.party === s.meta.playerPartyId ? null : 'You can only threaten your own side with a primary.';
    },
    resolve: (s, p) => {
      const m = memberOf(s, p)!;
      m.loyalty = Math.min(1, m.loyalty + 0.15);
      m.rebel = Math.max(0, m.rebel - 0.15);
      m.grudge = Math.max(-1, m.grudge - 0.3);
      log(s, 'congress', `${m.name} is told, gently, that a primary challenger is available. The message is received.`, { tags: ['congress', 'threat'] });
    },
  });
}

function agencyOf(s: GameState, p: Params) {
  return typeof p.agencyId === 'string' ? s.agencies[p.agencyId] : undefined;
}

export function registerAgencyActions(): void {
  registerAction<{ agencyId?: string; targetId?: string }>({
    id: 'nominate',
    label: 'Nominate an agency head',
    roles: ['head'],
    cost: () => ({ ap: 2, pc: 3 }),
    validate: (s, p) => {
      const a = agencyOf(s, p);
      if (!a) return 'Choose an agency.';
      const t = typeof p.targetId === 'string' ? s.characters[p.targetId] : undefined;
      if (!t || t.status !== 'active' || t.id === s.meta.playerId) return 'Choose someone to nominate.';
      if (t.kind === 'judge' || t.kind === 'foreignLeader' || t.kind === 'journalist') return `${t.name} cannot take that job.`;
      return null;
    },
    resolve: (s, p, r) => {
      const a = agencyOf(s, p)!;
      const t = s.characters[p.targetId as string]!;
      const v = confirmationVote(s, t, r);
      if (v.passed) {
        appoint(s, a, t);
        log(s, 'congress', `The Senate confirms ${t.name} as ${a.post}, ${v.yes} to ${v.no}.`, { tags: ['congress', 'confirmed'], refs: [t.id] });
      } else {
        remember(t, s.meta.playerId, 'humiliated', s.meta.day, 0.4);
        log(s, 'congress', `The Senate rejects ${t.name} for ${a.post}, ${v.yes} to ${v.no}.`, { tags: ['congress', 'rejected'], refs: [t.id] });
      }
    },
  });

  registerAction<{ agencyId?: string }>({
    id: 'fireAgencyHead',
    label: 'Fire an agency head',
    roles: ['head'],
    cost: () => ({ ap: 1, pc: 4 }),
    validate: (s, p) => {
      const a = agencyOf(s, p);
      if (!a) return 'Choose an agency.';
      return agencyHead(s, a) ? null : 'Nobody holds that post.';
    },
    resolve: (s, p, r) => fireHead(s, agencyOf(s, p)!, r),
  });

  registerAction<{ targetId?: string }>({
    id: 'orderInvestigation',
    label: 'Order the Justice Department to investigate someone',
    roles: ['head'],
    dark: true,
    cost: () => ({ ap: 2, pc: 5 }),
    validate: (s, p) => targetError(s, p) ?? (s.agencies.doj ? null : 'There is no Justice Department.'),
    resolve: (s, p, r) => {
      weaponise(s, s.agencies.doj!, target(s, p), 'investigation', r);
    },
  });

  registerAction<{ targetId?: string }>({
    id: 'orderAudit',
    label: 'Have the IRS audit someone',
    roles: ['head'],
    dark: true,
    cost: () => ({ ap: 1, pc: 4 }),
    validate: (s, p) => targetError(s, p) ?? (s.agencies.irs ? null : 'There is no tax agency.'),
    resolve: (s, p, r) => {
      weaponise(s, s.agencies.irs!, target(s, p), 'audit', r);
    },
  });

  registerAction<{ targetId?: string }>({
    id: 'pardon',
    label: 'Grant a pardon',
    roles: ['head'],
    cost: () => ({ ap: 1, pc: 3 }),
    validate: (s, p) => {
      const id = p.targetId;
      const t = typeof id === 'string' ? s.characters[id] : undefined;
      if (!t || t.id === s.meta.playerId) return 'Choose someone to pardon.';
      return t.status === 'dead' ? `${t.name} is beyond pardoning.` : null;
    },
    resolve: (s, p) => pardon(s, s.characters[p.targetId as string]!),
  });

  registerAction({
    id: 'selfPardon',
    label: 'Pardon yourself',
    roles: ['head'],
    dark: true,
    cost: () => ({ ap: 2, pc: 15 }),
    resolve: (s, _p, r) => {
      for (const sc of Object.values(s.scandals)) if (sc.subjectId === s.meta.playerId && sc.stage !== 'resolved') sc.evidence = Math.min(sc.evidence, 0.5);
      addStat(s, 'approval', -6);
      addStat(s, 'stability', -4);
      const f = addFact(s, { subjectId: s.meta.playerId, kind: 'selfPardon', summary: 'the pardon you granted yourself', severity: 0.9, evidence: 1, knownBy: [], implicates: [s.meta.playerId] });
      breakScandal(s, f, r, null);
    },
  });
}
