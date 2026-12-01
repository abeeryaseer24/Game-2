/** Legislative actions: bills, whipping, deals, signatures, vetoes, orders and the filibuster. */
import { activeBill, billDef, FILIBUSTER_OFF, governingParty, introduce, isLaw, signOrVeto } from '../congress';
import { addStat, applyEffects } from '../effects';
import { bump, L } from '../legacy';
import { log } from '../log';
import { getPack } from '../pack';
import { scheduleItem } from '../queue';
import type { GameState } from '../types';
import { registerAction, type Params } from './registry';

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
