/** The Capitol: seat charts, bills in motion, the catalogue, orders and the funding clock. */
import { useState } from 'react';
import {
  billDef,
  memberYes,
  type BillState,
  canBlock,
  FILIBUSTER_OFF,
  fundedUntil,
  getPack,
  isLaw,
  activeBill,
  projectBill,
  twoParties,
  type Chamber,
  type GameState,
} from '../engine';
import { longDate } from './format';
import { MembersPanel } from './MembersPanel';
import { RemovalPanel } from './RemovalPanel';
import { useDesk } from './store';

/** A hemicycle of dots, one per seat, left party on the left. */
function Hemicycle({ g, chamber, bill }: { g: GameState; chamber: Chamber; bill: BillState | null }) {
  const [right, left] = twoParties(g);
  const order = [left, ...Object.keys(chamber.byParty).filter((p) => p !== left && p !== right), right];
  const colours: string[] = [];
  const faded: boolean[] = [];
  const seated = g.legislature.members.filter((m) => m.chamber === chamber.id);
  const def = bill ? billDef(g, bill.billId) : undefined;
  if (seated.length) {
    // Seats run from the most left-wing member to the most right-wing.
    for (const m of [...seated].sort((a, b) => a.ideology - b.ideology)) {
      colours.push(g.parties[m.party]?.colour ?? '#888');
      faded.push(Boolean(def && bill && memberYes(g, m, bill, def) < 0.5));
    }
  } else {
    for (const p of order) for (let i = 0; i < (chamber.byParty[p] ?? 0); i++) {
      colours.push(g.parties[p]?.colour ?? '#888');
      faded.push(false);
    }
  }
  const n = colours.length;
  const rows = n > 200 ? 9 : 5;
  const seats: { x: number; y: number }[] = [];
  const radii = Array.from({ length: rows }, (_, i) => 40 + i * (60 / rows));
  const totalArc = radii.reduce((a, r) => a + r, 0);
  radii.forEach((r) => {
    const count = Math.round((n * r) / totalArc);
    for (let i = 0; i < count; i++) {
      const a = Math.PI - (Math.PI * (i + 0.5)) / count;
      seats.push({ x: 110 + r * Math.cos(a), y: 108 - r * Math.sin(a) });
    }
  });
  seats.sort((a, b) => Math.atan2(108 - b.y, b.x - 110) - Math.atan2(108 - a.y, a.x - 110));
  const dot = n > 200 ? 2.6 : 4.2;
  const majority = Math.floor(chamber.seats / 2) + 1;
  return (
    <figure className="hemi">
      <svg viewBox="0 0 220 115" role="img" aria-label={`${chamber.name}: ${order.map((p) => `${g.parties[p]?.shortName} ${chamber.byParty[p] ?? 0}`).join(', ')}`}>
        {seats.slice(0, n).map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={dot} fill={colours[i]} opacity={faded[i] ? 0.22 : 1} />
        ))}
      </svg>
      <figcaption>
        <b>{chamber.name}</b>
        <span>
          {order.map((p) => `${g.parties[p]?.shortName} ${chamber.byParty[p] ?? 0}`).join(', ')}. {majority} for a majority
        </span>
      </figcaption>
    </figure>
  );
}

const STAGE_TEXT: Record<string, string> = {
  house: 'In the House',
  senate: 'In the Senate',
  president: 'On the President’s desk',
  law: 'Law',
  dead: 'Failed',
  vetoed: 'Vetoed',
};

export function CongressRoom({ g }: { g: GameState }) {
  const act = useDesk((s) => s.act);
  const pack = getPack(g.meta.countryId);
  const me = g.meta.playerPartyId;
  const head = g.meta.role === 'head';
  const bills = Object.values(g.bills).sort((a, b) => b.introducedDay - a.introducedDay);
  const moving = bills.filter((b) => b.stage === 'house' || b.stage === 'senate' || b.stage === 'president');
  const [focusId, setFocusId] = useState<string | null>(null);
  const focus = moving.find((b) => b.id === focusId) ?? moving[0] ?? null;
  const done = bills.filter((b) => !moving.includes(b)).slice(0, 12);
  const deadline = fundedUntil(g);
  const shutdown = typeof g.flags['fiscal:shutdown'] === 'string';
  const opp = twoParties(g).find((p) => p !== me)!;
  const ideologyMark = (x: number) => `${Math.round((x + 1) * 50)}%`;

  return (
    <div className="room-congress">
      <RemovalPanel g={g} />
      <section className="sheet capitol">
        <div className="hemis">
          {g.legislature.chambers.map((c) => (
            <Hemicycle key={c.id} g={g} chamber={c} bill={focus} />
          ))}
        </div>
        <p className="meta">
          {g.flags[FILIBUSTER_OFF] ? 'The filibuster has been abolished: a simple majority passes bills in the Senate.' : `The filibuster stands: most bills need ${pack.congress.cloture} votes in the Senate.`}{' '}
          {shutdown ? (
            <b className="red">The government is shut down.</b>
          ) : deadline ? (
            <>
              Government funded until {longDate(deadline)}.{' '}
              {canBlock(g, opp) ? `The ${g.parties[opp]!.shortName}s have the votes to block the next funding bill.` : ''}
            </>
          ) : null}
        </p>
      </section>

      <section className="sheet">
        <h3>Bills in motion</h3>
        {moving.length === 0 && <p className="empty-ink">Nothing before Congress. Introduce something below.</p>}
        {focus && <p className="meta">Seat charts show the {billDef(g, focus.billId)?.title}: faded seats are projected to vote no.</p>}
        {moving.map((b) => {
          const def = billDef(g, b.billId)!;
          const proj = projectBill(g, b);
          const mine = b.sponsorParty === me;
          return (
            <article key={b.id} className={`bill${focus?.id === b.id ? ' focus' : ''}`} onClick={() => setFocusId(b.id)}>
              <header>
                <h4>{def.title}</h4>
                <span className="stage">{STAGE_TEXT[b.stage]}</span>
              </header>
              <p className="summary">
                {def.summary} <span className="sponsor">Sponsored by the {g.parties[b.sponsorParty]?.shortName}s.</span>
              </p>
              <div className="counts">
                {proj.map((v) => (
                  <span key={v.chamber} className={v.passed ? 'pass' : 'fail'}>
                    {g.legislature.chambers.find((c) => c.id === v.chamber)?.name}: {v.yes} yes of {v.needed} needed
                  </span>
                ))}
                {b.stage !== 'president' && <span>Vote in {Math.max(0, b.nextVoteDay - g.meta.day)} days</span>}
              </div>
              <div className="quick">
                {b.stage === 'president' && head ? (
                  <>
                    <button onClick={() => act({ type: 'decideBill', params: { billStateId: b.id, sign: true } })}>Sign it</button>
                    <button className="dark" onClick={() => act({ type: 'decideBill', params: { billStateId: b.id, sign: false } })}>
                      Veto it
                    </button>
                  </>
                ) : b.stage !== 'president' ? (
                  <>
                    <button onClick={() => act({ type: 'whipVotes', params: { billStateId: b.id } })}>{mine ? 'Whip your side for it' : 'Whip your side against it'}</button>
                    {mine && <button onClick={() => act({ type: 'cutDeal', params: { billStateId: b.id } })}>Cut a deal across the aisle</button>}
                  </>
                ) : null}
              </div>
            </article>
          );
        })}
      </section>

      <MembersPanel g={g} bill={focus} />

      <div className="war-cols">
        <section className="sheet">
          <h3>The catalogue</h3>
          <ul className="catalogue">
            {pack.bills.map((d) => {
              const law = isLaw(g, d.id);
              const active = Boolean(activeBill(g, d.id));
              return (
                <li key={d.id}>
                  <div>
                    <b>{d.title}</b>
                    <span className="lean" aria-label={`Ideology ${d.ideology}`}>
                      <i style={{ left: ideologyMark(d.ideology) }} />
                    </span>
                    <small>
                      {d.summary} Weight {d.significance} of 5.
                    </small>
                  </div>
                  <button className="inline" disabled={law || active} onClick={() => act({ type: 'introduceBill', params: { billId: d.id } })}>
                    {law ? 'Law' : active ? 'Before Congress' : 'Introduce'}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <div className="stack">
          {head && (
            <section className="sheet">
              <h3>Executive orders</h3>
              <ul className="catalogue">
                {pack.orders.map((o) => {
                  const signed = g.orders[o.id] !== undefined;
                  const struck = Boolean(g.flags[`order:struck:${o.id}`]);
                  return (
                    <li key={o.id}>
                      <div>
                        <b>{o.title}</b>
                        <small>{o.summary}</small>
                      </div>
                      <button className="inline" disabled={signed} onClick={() => act({ type: 'signOrder', params: { orderId: o.id } })}>
                        {struck ? 'Struck down' : signed ? 'Signed' : 'Sign'}
                      </button>
                    </li>
                  );
                })}
              </ul>
              {!g.flags[FILIBUSTER_OFF] && (
                <button className="secondary danger" onClick={() => act({ type: 'endFilibuster' })}>
                  Abolish the filibuster (25 capital)
                </button>
              )}
            </section>
          )}
          <section className="sheet">
            <h3>The record</h3>
            {done.length === 0 && <p className="empty-ink">No votes yet this Congress.</p>}
            {done.map((b) => {
              const last = b.votes.at(-1);
              return (
                <p key={b.id} className="record">
                  <b>{billDef(g, b.billId)?.title}</b>: {(STAGE_TEXT[b.stage] ?? b.stage).toLowerCase()}
                  {last ? `, ${last.yes}–${last.no} in the ${g.legislature.chambers.find((c) => c.id === last.chamber)?.name}` : ''}
                </p>
              );
            })}
          </section>
        </div>
      </div>
    </div>
  );
}
