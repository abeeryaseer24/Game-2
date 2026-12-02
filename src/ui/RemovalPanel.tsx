/** Articles of impeachment, or a 25th Amendment declaration: the stage, the count, and who might still move. */
import { useMemo } from 'react';
import { activeRemoval, caseAgainst, lastRemoval, presidentId, projectRemoval, removalYes, strengthOf, type GameState, type Removal } from '../engine';
import { useDesk } from './store';

const TRACK: Record<Removal['kind'], { stage: Removal['stage']; label: string }[]> = {
  impeachment: [
    { stage: 'inquiry', label: 'Inquiry' },
    { stage: 'house', label: 'House vote' },
    { stage: 'trial', label: 'Senate trial' },
    { stage: 'closed', label: 'Verdict' },
  ],
  twentyFifth: [
    { stage: 'contest', label: 'Declaration contested' },
    { stage: 'closed', label: 'Congress decides' },
  ],
};

const VERDICT: Record<string, string> = {
  dropped: 'No articles',
  failedInHouse: 'Not impeached',
  acquitted: 'Acquitted',
  convicted: 'Convicted',
  restored: 'Restored to office',
  removed: 'Removed',
  resigned: 'Resigned',
  stoodAside: 'Stood aside',
};

export function RemovalPanel({ g }: { g: GameState }) {
  const act = useDesk((s) => s.act);
  const open = activeRemoval(g);
  const last = lastRemoval(g);
  const rem = open ?? (last && g.meta.day - last.startedDay < 150 ? last : undefined);
  const pres = presidentId(g);
  const opposition = g.meta.role !== 'head';
  const presCase = pres && opposition && !open ? caseAgainst(g, pres).strength : 0;

  const projection = useMemo(() => (open && open.stage !== 'closed' ? projectRemoval(g, open) : []), [g, open]);
  const swing = useMemo(() => {
    if (!open || open.side === 'none' || !projection.length) return [];
    const strength = strengthOf(g, open);
    const chamberIds = new Set(projection.map((v) => v.chamber));
    return g.legislature.members
      .filter((m) => chamberIds.has(m.chamber) && !open.memberWhip.includes(m.id))
      .map((m) => ({ m, p: removalYes(g, open, m, strength) }))
      .filter((x) => x.p > 0.12 && x.p < 0.88)
      .sort((a, b) => Math.abs(a.p - 0.5) - Math.abs(b.p - 0.5))
      .slice(0, 8);
  }, [g, open, projection]);

  if (!rem) {
    if (!opposition || presCase < 0.2 || !pres) return null;
    return (
      <section className="sheet articles">
        <h3>A case against the President</h3>
        <p className="meta">
          The evidence against {g.characters[pres]?.name} would support articles of impeachment. Case strength {(presCase * 100).toFixed(0)} of 100. The House impeaches by a simple majority;
          the Senate convicts with two-thirds.
        </p>
        <div className="quick">
          <button className="dark" onClick={() => act({ type: 'pushImpeachment' })}>Move to impeach (10 capital)</button>
        </div>
      </section>
    );
  }

  const target = g.characters[rem.targetId];
  const track = TRACK[rem.kind];
  const at = rem.stage === 'closed' ? track.length - 1 : track.findIndex((t) => t.stage === rem.stage);
  const days = Math.max(0, rem.nextDay - g.meta.day);
  const chamberName = (id: string) => g.legislature.chambers.find((c) => c.id === id)?.name ?? id;
  const docket = `H. Res. ${100 + (Number(rem.id.replace(/\D/g, '')) % 900)}`;

  return (
    <section className="sheet articles" aria-label={rem.kind === 'impeachment' ? 'Impeachment' : '25th Amendment'}>
      {rem.outcome && <span className="stamp">{VERDICT[rem.outcome]}</span>}
      <p className="docket">{rem.kind === 'impeachment' ? `${docket}, first session` : 'Amendment XXV, section 4'}</p>
      <h3>{rem.kind === 'impeachment' ? `Impeaching ${target?.name ?? 'the President'}` : `Declaring ${target?.name ?? 'the President'} unable to serve`}</h3>
      <ol className="charges">
        {rem.articles.map((a, i) => (
          <li key={i}>
            <span>{rem.kind === 'impeachment' ? `Article ${['I', 'II', 'III', 'IV', 'V'][i] ?? i + 1}.` : 'Declared.'}</span> {a}
          </li>
        ))}
      </ol>
      <ol className="track">
        {track.map((t, i) => (
          <li key={t.stage} className={i < at ? 'past' : i === at ? 'now' : undefined}>
            {t.label}
          </li>
        ))}
      </ol>
      {rem.votes.map((v, i) => (
        <p key={i} className="tally">
          {chamberName(v.chamber)}: {v.yes} for, {v.no} against, {v.needed} needed. {v.passed ? 'Carried.' : 'Fails.'}
        </p>
      ))}
      {open && (
        <>
          <p className="tally next">
            {projection.map((v) => `${chamberName(v.chamber)} count today: ${v.yes} of ${v.needed}`).join('; ')}. Vote in {days} {days === 1 ? 'day' : 'days'}.
          </p>
          {open.side !== 'none' && (
            <>
              <div className="quick">
                <button onClick={() => act({ type: 'whipRemoval' })}>{open.side === 'defend' ? 'Hold your party together' : 'Work the count'} (4 capital)</button>
                {open.targetId === g.meta.playerId && (
                  <button className="dark" onClick={() => act({ type: 'resignOffice' })}>
                    {open.kind === 'twentyFifth' ? 'Step aside' : 'Resign'}
                  </button>
                )}
              </div>
              {swing.length > 0 && (
                <>
                  <h4 className="swing-head">Still movable</h4>
                  <ul className="swing">
                    {swing.map(({ m, p }) => (
                      <li key={m.id}>
                        <i className="swatch-dot" style={{ background: g.parties[m.party]?.colour }} />
                        <span>
                          {m.name} <small>{m.state}</small>
                        </span>
                        <b>{Math.round(p * 100)}% to remove</b>
                        <button className="inline" onClick={() => act({ type: 'lobbyOnRemoval', params: { memberId: m.id } })}>
                          Call
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
