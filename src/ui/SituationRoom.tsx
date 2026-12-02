/** The Situation Room: wars in progress, live crises, the world's flashpoints, and emergency powers. */
import { balanceOfForces, ceasefireChance, emergencyDaysLeft, nationLeader, nationProfile, openWars, WAR, type GameState, type War } from '../engine';
import { money } from './format';
import { OrderButton } from './OrderButton';

function Theatre({ g, w }: { g: GameState; w: War }) {
  const n = g.nations[w.nationId]!;
  const p = nationProfile(g, n.id);
  const leader = nationLeader(g, n);
  const forces = balanceOfForces(g, w);
  const head = g.meta.role === 'head';
  const days = g.meta.day - w.startedDay + 1;
  const odds = Math.round(ceasefireChance(g, w) * 100);
  const nationId = n.id;
  return (
    <section className="sheet theatre" aria-label={`War with ${n.name}`}>
      <h3>War with {n.name}</h3>
      <header>
        <span>
          Day {days}, {WAR.levelName[w.level].toLowerCase()}
        </span>
        <span>{w.authorized ? 'Authorised by Congress' : days >= WAR.powersDays ? 'Unauthorised: Congress can vote to withdraw' : `Unauthorised: ${WAR.powersDays - days} days before the war-powers clock runs out`}</span>
      </header>
      <div className="front" role="img" aria-label={`Momentum ${Math.round(w.momentum)}`}>
        <i style={{ left: `${50 + w.momentum / 2}%` }} />
      </div>
      <div className="front-legend">
        <span>Losing</span>
        <span>Stalemate</span>
        <span>Winning</span>
      </div>
      <div className="levels" aria-label="Escalation">
        {[1, 2, 3, 4].map((l) => (
          <span key={l} className={l === w.level ? 'on' : l < w.level ? 'past' : undefined}>
            {WAR.levelName[l]}
          </span>
        ))}
      </div>
      <div className="ticker">
        <div>
          <span>American dead</span>
          <b className="red">{w.casualties.toLocaleString('en-US')}</b>
        </div>
        <div>
          <span>Spent</span>
          <b>{money(w.spent)}</b>
        </div>
        <div>
          <span>Monthly cost</span>
          <b>{money(WAR.monthlyCost[w.level])}</b>
        </div>
        <div>
          <span>War weariness</span>
          <b className={w.weariness > 50 ? 'red' : ''}>{Math.round(w.weariness)}</b>
        </div>
        <div>
          <span>Our strength</span>
          <b>{Math.round(forces.ours)}</b>
        </div>
        <div>
          <span>Theirs</span>
          <b>{Math.round(forces.theirs)}</b>
        </div>
        <div>
          <span>Munitions</span>
          <b className={g.defense.munitions < 15 ? 'red' : ''}>{Math.round(g.defense.munitions)}</b>
        </div>
        <div>
          <span>Talks</span>
          <b>{Math.round(w.talks)}</b>
        </div>
      </div>
      <p className="meta" style={{ marginTop: 10 }}>
        {leader ? `${leader.name} ${p.nuclear ? 'commands a nuclear arsenal' : 'has no nuclear weapons'}.` : ''} {w.blockade ? 'The Navy is blockading their ports.' : ''}{' '}
        {w.coalition.length ? `Fighting alongside you: ${w.coalition.map((c) => g.nations[c]?.name).join(', ')}.` : 'No allies have joined.'} A ceasefire offer now has about a {odds}% chance.
        {g.defense.munitions < 15 ? ' Stocks are nearly gone: fund a munitions surge or wartime production in the Treasury.' : ''}
      </p>
      {head ? (
        <div className="orders-grid">
          <OrderButton g={g} id="escalateWar" params={{ nationId }} />
          <OrderButton g={g} id="deescalateWar" params={{ nationId }} />
          <OrderButton g={g} id="seekWarAuthorization" params={{ nationId }} />
          <OrderButton g={g} id="toggleBlockade" params={{ nationId }} label={w.blockade ? 'Lift the blockade' : 'Blockade their ports'} />
          <OrderButton g={g} id="rallyCoalition" params={{ nationId }} />
          <OrderButton g={g} id="backchannel" params={{ nationId }} />
          <OrderButton g={g} id="seekCeasefire" params={{ nationId }} />
          <OrderButton g={g} id="warBonds" />
          <OrderButton g={g} id="withdrawForces" params={{ nationId }} />
          <OrderButton g={g} id="censorWar" params={{ nationId }} />
        </div>
      ) : (
        <div className="orders-grid">
          <OrderButton g={g} id="forceWarPowersVote" params={{ nationId }} />
        </div>
      )}
    </section>
  );
}

export function SituationRoom({ g }: { g: GameState }) {
  const head = g.meta.role === 'head';
  const wars = openWars(g);
  const crises = Object.values(g.crises).filter((c) => c.outcome === null && c.kind !== 'war');
  const past = Object.values(g.wars).filter((w) => w.outcome !== null).slice(-4);
  const hot = Object.values(g.nations).sort((a, b) => b.tension - a.tension).slice(0, 8);
  const r = g.regime;
  const left = emergencyDaysLeft(g);
  const OUTCOME: Record<string, string> = { victory: 'won', ceasefire: 'ceasefire', withdrawal: 'withdrew', stalemate: 'stalemate' };

  return (
    <div className="room-situation">
      {wars.map((w) => (
        <Theatre key={w.id} g={g} w={w} />
      ))}

      <section className="sheet">
        <h3>Live crises</h3>
        {crises.length === 0 && <p className="empty-ink">Nothing is burning at home.</p>}
        {crises.map((c) => {
          const m = c.ministerId ? g.characters[c.ministerId] : undefined;
          return (
            <div key={c.id} className="crisis big">
              <h4>{c.title}</h4>
              <div className="gauge wide">
                <span>Response</span>
                <i style={{ width: `${c.response * 100}%`, background: c.response >= 0.5 ? 'var(--good)' : 'var(--void)' }} />
                <b>{Math.round(c.response * 100)}</b>
              </div>
              <p className="meta">
                Day {g.meta.day - c.startedDay + 1}, severity {Math.round(c.severity * 10)} of 10{m ? `. ${m.name} is in charge.` : '.'}
              </p>
            </div>
          );
        })}
        {past.length > 0 && (
          <>
            <h3 className="sub-h">Past wars</h3>
            {past.map((w) => (
              <p key={w.id} className="record">
                <b>{g.nations[w.nationId]?.name}</b>: {OUTCOME[w.outcome ?? '']}, {w.casualties.toLocaleString('en-US')} dead, {money(w.spent)}.
              </p>
            ))}
          </>
        )}
      </section>

      <div className="war-cols">
        <section className="sheet">
          <h3>Flashpoints</h3>
          {hot.map((n) => {
            const p = nationProfile(g, n.id);
            return (
              <div key={n.id} className="gauge wide" title={p.interests}>
                <span>
                  {n.name}
                  {n.atWar ? ', at war' : p.nuclear ? ', nuclear' : ''}
                </span>
                <i style={{ width: `${n.tension}%`, background: n.tension > 70 ? 'var(--void)' : 'var(--ink)' }} />
                <b>{Math.round(n.tension)}</b>
              </div>
            );
          })}
          <p className="meta">Tension over 85 starts a standoff. Strikes, calls, trade and sanctions are in the World room.</p>
        </section>

        <section className="sheet">
          <h3>Emergency powers</h3>
          <dl className="effort">
            <div>
              <dt>Government</dt>
              <dd>{r.type === 'democracy' ? 'Constitutional' : r.type === 'emergency' ? `State of emergency, ${left} days left` : r.type === 'dictatorship' ? 'Rule by decree' : r.type === 'junta' ? 'Military rule' : 'Provisional'}</dd>
            </div>
            <div>
              <dt>Press freedom</dt>
              <dd>{Math.round(r.pressFreedom)} of 100</dd>
            </div>
            <div>
              <dt>Independent courts</dt>
              <dd>{Math.round(r.judicialIndependence)} of 100</dd>
            </div>
            <div>
              <dt>Elections</dt>
              <dd>{r.electionsSuspended ? 'Suspended' : 'On schedule'}</dd>
            </div>
          </dl>
          {head ? (
            <>
              <p className="meta" style={{ marginTop: 10 }}>
                A declaration runs 90 days and lapses unless you extend it, at most four times; every extension costs you approval abroad and at home, and makes the courts likelier to strike it down. Congress can end it over your veto with two-thirds.
              </p>
              <div className="orders-grid">
                {r.type === 'democracy' && <OrderButton g={g} id="declareEmergency" />}
                {r.type === 'emergency' && (
                  <>
                    <OrderButton g={g} id="liftEmergency" />
                    <OrderButton g={g} id="extendEmergency" />
                    {r.electionsSuspended ? <OrderButton g={g} id="restoreElections" /> : <OrderButton g={g} id="suspendElections" />}
                    <OrderButton g={g} id="purgeCourts" />
                    <OrderButton g={g} id="proclaimRule" />
                  </>
                )}
                {(r.type === 'dictatorship' || r.type === 'revolutionary') && <OrderButton g={g} id="restoreConstitution" />}
              </div>
            </>
          ) : (
            <div className="orders-grid">
              <OrderButton g={g} id="organiseRally" />
              <OrderButton g={g} id="generalStrike" />
              <OrderButton g={g} id="courtOfficers" />
              <OrderButton g={g} id="launchUprising" />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
