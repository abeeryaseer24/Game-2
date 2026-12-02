/** The campaign war room: tile map, money, groups, polls, primaries and election night. */
import { useMemo, useState } from 'react';
import {
  blocCrosstabs,
  blocSwing,
  issueTable,
  nationalShare,
  daysToElection,
  forecast,
  getPack,
  isElectionYear,
  MAJORITY_EV,
  TOTAL_DELEGATES,
  twoParties,
  unitShare,
  willingness,
  type ElectionResult,
  type ElectoralUnit,
  type GameState,
} from '../engine';
import { longDate } from './format';
import { useDesk } from './store';
import { UsMap } from './UsMap';
import { DebateStage, Manager, Ticket } from './Trail';

const GROUP_KIND: Record<string, string> = {
  committee: 'Party committee',
  superPac: 'Super PAC',
  interest: 'Interest group',
  stateNetwork: 'State network',
};

function tint(colour: string, margin: number): string {
  // Safe seats in full colour, leaners lighter, toss-ups in manila.
  if (margin < 2) return 'var(--tossup)';
  const alpha = margin > 15 ? 1 : margin > 7 ? 0.78 : 0.5;
  return `color-mix(in srgb, ${colour} ${Math.round(alpha * 100)}%, var(--field))`;
}

function EvBar({ g, ev, label }: { g: GameState; ev: Record<string, number>; label: string }) {
  const [right, left] = twoParties(g);
  const r = ev[right] ?? 0;
  const l = ev[left] ?? 0;
  return (
    <div className="evbar" aria-label={label}>
      <div className="evbar-track">
        <i style={{ width: `${(l / 538) * 100}%`, background: g.parties[left]!.colour }} />
        <i style={{ width: `${((538 - l - r) / 538) * 100}%`, background: 'transparent' }} />
        <i style={{ width: `${(r / 538) * 100}%`, background: g.parties[right]!.colour }} />
        <span className="mark" style={{ left: '50%' }} aria-hidden="true" />
      </div>
      <div className="evbar-legend">
        <span>
          {g.parties[left]!.shortName} <b>{l}</b>
        </span>
        <span>{MAJORITY_EV} to win</span>
        <span>
          <b>{r}</b> {g.parties[right]!.shortName}
        </span>
      </div>
    </div>
  );
}

function ElectionNight({ g, result }: { g: GameState; result: ElectionResult }) {
  const units = getPack(g.meta.countryId).units;
  const [hour, setHour] = useState(30);
  const [right, left] = twoParties(g);
  const called = units.filter((u) => (result.units[u.id]?.calledAt ?? 99) <= hour);
  const ev: Record<string, number> = { [right]: 0, [left]: 0 };
  for (const u of called) ev[result.units[u.id]!.winner] = (ev[result.units[u.id]!.winner] ?? 0) + u.ev;
  const clock = (h: number) => {
    const hh = Math.floor(h) % 24;
    const mm = h % 1 ? '30' : '00';
    return `${hh === 0 ? 12 : hh > 12 ? hh - 12 : hh}:${mm} ${hh >= 12 && hh < 24 ? 'pm' : 'am'}`;
  };
  return (
    <section className="night">
      <h2>Election night, {longDate(result.date)}</h2>
      <label className="clock">
        <span>Eastern time {clock(hour)}</span>
        <input type="range" min={18} max={30} step={0.5} value={hour} onChange={(e) => setHour(Number(e.target.value))} aria-label="Time on election night" />
      </label>
      <EvBar g={g} ev={ev} label="Electoral votes called" />
      <UsMap
        units={units}
        selected={null}
        onSelect={() => undefined}
        colourOf={(u) => {
          const res = result.units[u.id];
          if (!res || res.calledAt > hour) return 'var(--rule-soft)';
          return tint(g.parties[res.winner]!.colour, Math.abs((res.share[res.winner] ?? 50) - 50) * 2);
        }}
      />
      <p className="popular">
        Popular vote: {g.parties[left]!.shortName} {(result.popular[left] ?? 0).toFixed(1)}M, {g.parties[right]!.shortName} {(result.popular[right] ?? 0).toFixed(1)}M
        {result.kind === 'presidential' && hour >= 30 && result.winner ? `. ${g.characters[result.nominees[result.winner] ?? '']?.name ?? g.parties[result.winner]!.shortName} wins.` : ''}
      </p>
      <p className="popular">
        House {result.houseAfter[left]}–{result.houseAfter[right]}, Senate {result.senateAfter[left]}–{result.senateAfter[right]}
      </p>
    </section>
  );
}

/** Issues voters care about, and how each bloc is breaking. */
function Electorate({ g }: { g: GameState }) {
  const act = useDesk((s) => s.act);
  const pack = getPack(g.meta.countryId);
  const [right, left] = twoParties(g);
  const issues = issueTable(g);
  const national = nationalShare(g)[right] ?? 50;
  const tabs = blocCrosstabs(g, national);
  const poll = [...g.campaign.polls].reverse().find((p) => p.blocs);
  const R = g.parties[right]!;
  const L = g.parties[left]!;
  const top = issues[0]?.salience ?? 100;
  return (
    <div className="war-cols">
      <section className="sheet issues">
        <h3>What voters care about</h3>
        <p className="meta">Longer bars matter more this year. The tick shows which party the country trusts on it.</p>
        <ul className="issue-list">
          {issues.map((i) => (
            <li key={i.id}>
              <span className="issue-name">{i.label}</span>
              <span className="sal" aria-label={`Salience ${Math.round(i.salience)}`}>
                <i style={{ width: `${(i.salience / Math.max(top, 1)) * 100}%` }} />
              </span>
              <span className="trust" aria-label={`Trusted: ${i.trust > 0.05 ? R.shortName : i.trust < -0.05 ? L.shortName : 'neither'}`}>
                <span style={{ background: L.colour }} />
                <span style={{ background: R.colour }} />
                <b style={{ left: `${50 + i.trust * 50}%` }} />
              </span>
              <button className="inline" onClick={() => act({ type: 'setAgenda', params: { issueId: i.id } })}>
                Make it the issue
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className="sheet blocs">
        <h3>Voter blocs</h3>
        <p className="meta">
          Two-party share by bloc{poll ? `; italic figures are ${poll.pollster}, ${poll.date}` : ''}. Courting a bloc costs $3M and two days.
        </p>
        <table className="ledger">
          <thead>
            <tr>
              <th>Bloc</th>
              <th className="n">Share</th>
              <th>Split</th>
              <th className="n">Swing</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {(pack.blocs ?? []).map((b) => {
              const r = tabs[b.id] ?? 50;
              const sw = blocSwing(g, b.id);
              const polled = poll?.blocs?.[b.id];
              return (
                <tr key={b.id}>
                  <td>{b.label}</td>
                  <td className="n">{Math.round(b.share * 100)}%</td>
                  <td>
                    <span className="split-bar" aria-label={`${L.shortName} ${(100 - r).toFixed(0)}, ${R.shortName} ${r.toFixed(0)}`}>
                      <i style={{ width: `${100 - r}%`, background: L.colour }} />
                      <i style={{ width: `${r}%`, background: R.colour }} />
                    </span>
                    <small className="sub">
                      {L.shortName[0]} {(100 - r).toFixed(0)}, {R.shortName[0]} {r.toFixed(0)}
                      {polled !== undefined ? <em>; polled {(100 - polled).toFixed(0)}–{polled.toFixed(0)}</em> : null}
                    </small>
                  </td>
                  <td className={`n ${Math.abs(sw) < 0.3 ? '' : (sw > 0) === (right === g.meta.playerPartyId) ? 'green' : 'red'}`}>
                    {Math.abs(sw) < 0.05 ? 'even' : `${sw > 0 ? R.shortName[0] : L.shortName[0]}+${Math.abs(sw).toFixed(1)}`}
                  </td>
                  <td>
                    <button className="inline" onClick={() => act({ type: 'courtBloc', params: { blocId: b.id } })}>
                      Court
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}

export function CampaignRoom({ g }: { g: GameState }) {
  const act = useDesk((s) => s.act);
  const pack = getPack(g.meta.countryId);
  const [right, left] = twoParties(g);
  const me = g.meta.playerPartyId;
  const c = g.campaign;
  const [unitId, setUnitId] = useState<string | null>('PA');
  const [amount, setAmount] = useState(10);
  const [replay, setReplay] = useState(false);
  const f = useMemo(() => forecast(g), [g]);
  const unit = pack.units.find((u) => u.id === unitId);
  const share = unit ? unitShare(g, unit) : null;
  const lastResult = c.results.at(-1);
  const daysSince = lastResult ? Math.round((Date.parse(g.meta.date) - Date.parse(lastResult.date)) / 86400000) : 999;
  const mult = isElectionYear(g) ? (c.nextElection.kind === 'presidential' ? 3 : 2) : 1;
  const recentPolls = c.polls.slice(-6).reverse();
  const unitPoll = unit ? [...c.polls].reverse().find((p) => p.states[unit.id]) : undefined;
  const leanText = (u: ElectoralUnit) => (u.lean === 0 ? 'Even' : u.lean > 0 ? `${g.parties[right]!.shortName[0]}+${u.lean}` : `${g.parties[left]!.shortName[0]}+${-u.lean}`);

  if (lastResult && (daysSince < 60 || replay)) {
    return (
      <div className="room-campaign">
        <ElectionNight g={g} result={lastResult} />
        {daysSince >= 60 && (
          <button className="secondary" onClick={() => setReplay(false)}>
            Back to the campaign
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="room-campaign">
      <DebateStage g={g} />
      <section className="war sheet">
        <div className="war-head">
          <h2>
            {c.nextElection.kind === 'presidential' ? 'Presidential election' : 'Midterm elections'}, {longDate(c.nextElection.date)}
          </h2>
          <span className="countdown">{daysToElection(g)} days</span>
        </div>
        <EvBar g={g} ev={f.ev} label="Forecast electoral votes" />
        <UsMap
          caption={`${g.parties[left]!.shortName} blue, ${g.parties[right]!.shortName} red; darker is safer, manila is a toss-up`}
          units={pack.units}
          selected={unitId}
          onSelect={setUnitId}
          colourOf={(u) => {
            const sh = unitShare(g, u);
            const w = (sh[right] ?? 50) >= 50 ? right : left;
            return tint(g.parties[w]!.colour, Math.abs((sh[right] ?? 50) - 50) * 2);
          }}
        />
        {lastResult && (
          <button className="inline" onClick={() => setReplay(true)}>
            Replay the last election night
          </button>
        )}
      </section>

      <div className="war-cols">
        {unit && share && (
          <section className="statecard sheet" aria-label={unit.name}>
            <h3>{unit.name}</h3>
            <p className="meta">
              {unit.ev} electoral {unit.ev === 1 ? 'vote' : 'votes'}, lean {leanText(unit)}
              {unit.votes ? `, about ${unit.votes.toFixed(1)}M voters` : ''}
            </p>
            <div className="split">
              <span style={{ color: g.parties[left]!.colour }}>{g.parties[left]!.shortName} {share[left]!.toFixed(1)}%</span>
              <span style={{ color: g.parties[right]!.colour }}>{share[right]!.toFixed(1)}% {g.parties[right]!.shortName}</span>
            </div>
            {unitPoll && (
              <p className="meta">
                Latest poll ({unitPoll.pollster}, {unitPoll.date}): {g.parties[left]!.shortName} {unitPoll.states[unit.id]![left]}, {g.parties[right]!.shortName} {unitPoll.states[unit.id]![right]}
              </p>
            )}
            <dl className="effort">
              {[left, right].map((p) => {
                const e = c.effort[unit.id];
                return (
                  <div key={p}>
                    <dt style={{ color: g.parties[p]!.colour }}>{g.parties[p]!.shortName}</dt>
                    <dd>
                      ${(e?.ads[p] ?? 0).toFixed(1)}M of ads, {e?.offices[p] ?? 0} offices, {(e?.rallies[p] ?? 0).toFixed(1)} rallies
                    </dd>
                  </div>
                );
              })}
            </dl>
            <div className="quick">
              {[2, 5, 10].map((m) => (
                <button key={m} onClick={() => act({ type: 'runAds', params: { unitId: unit.id, amount: m } })}>
                  Buy ${m}M of ads
                </button>
              ))}
              <button onClick={() => act({ type: 'holdRally', params: { unitId: unit.id } })}>Hold a rally</button>
              <button onClick={() => act({ type: 'openOffice', params: { unitId: unit.id } })}>Open field offices ($2M)</button>
            </div>
          </section>
        )}

        <section className="chest sheet">
          <h3>War chest</h3>
          <dl>
            {[me, me === right ? left : right].map((p) => (
              <div key={p}>
                <dt>{p === me ? 'Yours' : `${g.parties[p]!.shortName}s`}</dt>
                <dd>
                  ${(c.funds[p] ?? 0).toFixed(1)}M <small>raised ${(c.raised[p] ?? 0).toFixed(0)}M, spent ${(c.spent[p] ?? 0).toFixed(0)}M</small>
                </dd>
              </div>
            ))}
          </dl>
          <div className="quick">
            <button onClick={() => act({ type: 'fundraiser' })}>Host a fundraiser</button>
            <label className="amount">
              <span>$</span>
              <input type="number" min={1} value={amount} onChange={(e) => setAmount(Number(e.target.value))} aria-label="Amount for the campaign manager" />
              <span>M</span>
            </label>
            <button onClick={() => act({ type: 'autoCampaign', params: { amount } })}>Let the campaign manager spend it</button>
          </div>
        </section>
      </div>

      {c.primary && (
        <section className="sheet primary">
          <h3>The {g.parties[c.primary.partyId]!.shortName} nomination</h3>
          {c.primary.candidates.concat(Object.keys(c.primary.delegates).filter((k) => !c.primary!.candidates.includes(k))).map((id) => {
            const d = c.primary!.delegates[id] ?? 0;
            const out = !c.primary!.candidates.includes(id);
            return (
              <div key={id} className={`gauge wide${out ? ' out' : ''}`}>
                <span>{id === g.meta.playerId ? 'You' : g.characters[id]?.name}</span>
                <i style={{ width: `${(d / TOTAL_DELEGATES) * 100}%` }} />
                <b>{Math.round(d)}</b>
              </div>
            );
          })}
          <p className="meta">
            {c.primary.winner
              ? `${c.primary.winner === g.meta.playerId ? 'You have' : `${g.characters[c.primary.winner]?.name} has`} the nomination.`
              : `Next: ${c.primary.schedule[c.primary.next]?.label} on ${c.primary.schedule[c.primary.next]?.date}. ${TOTAL_DELEGATES / 2 + 1} delegates to win.`}
          </p>
        </section>
      )}

      <Ticket g={g} />
      <Manager g={g} />
      {g.electorate && <Electorate g={g} />}

      <div className="war-cols">
        <section className="sheet groups">
          <h3>Who is paying</h3>
          <table className="ledger">
            <thead>
              <tr>
                <th>Group</th>
                <th>Backing</th>
                <th className="n">Monthly</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {Object.values(c.groups)
                .sort((a, b) => b.capacity - a.capacity)
                .map((gr) => {
                  const w = gr.backing ? willingness(g, gr, gr.backing) : 0;
                  return (
                    <tr key={gr.id}>
                      <td>
                        {gr.name}
                        <small className="sub">
                          {GROUP_KIND[gr.kind]}, {gr.issue}
                          {gr.tycoonId ? `, funded by ${g.characters[gr.tycoonId]?.name}` : ''}
                        </small>
                      </td>
                      <td>{gr.backing ? <span className="swatch-dot" style={{ background: g.parties[gr.backing]!.colour }} title={g.parties[gr.backing]!.shortName} /> : '—'}</td>
                      <td className="n">${(gr.capacity * w * mult).toFixed(1)}M</td>
                      <td>
                        {gr.kind === 'interest' || gr.kind === 'stateNetwork' ? (
                          <button className="inline" onClick={() => act({ type: 'courtGroup', params: { groupId: gr.id } })}>
                            Court
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </section>

        <section className="sheet polls">
          <h3>Polls</h3>
          {recentPolls.length === 0 && <p className="empty-ink">Pollsters start in earnest about a year out.</p>}
          {recentPolls.map((p, i) => (
            <p key={i} className="poll">
              <span>{p.date}</span> {p.pollster}: <b style={{ color: g.parties[left]!.colour }}>{p.national[left]}</b> – <b style={{ color: g.parties[right]!.colour }}>{p.national[right]}</b>
            </p>
          ))}
        </section>
      </div>
    </div>
  );
}
