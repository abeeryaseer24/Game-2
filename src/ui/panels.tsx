/** Desk furniture: wire roll, card index, telex, files, docket, treasury slip. */
import { useMemo } from 'react';
import { choiceCost, findStorylet, getPack, PC_FLOOR, renderTemplate, type Character, type GameState } from '../engine';
import { KIND_LABEL, MEMORY_LABEL, money, shortDate, STAGE_LABEL, STAGES } from './format';
import { useDesk } from './store';

const SHOW_KINDS: Character['kind'][] = ['minister', 'partyFigure', 'legislator', 'officer', 'official', 'judge', 'tycoon', 'personality', 'athlete', 'journalist', 'donor', 'activist'];

export function Wire({ g }: { g: GameState }) {
  const entries = g.history.slice(-60).reverse();
  return (
    <section className="roll" aria-label="Wire log">
      <h2>Wire</h2>
      {entries.length === 0 && <p>Nothing on the wire yet. Advance a day.</p>}
      {entries.map((e, i) => (
        <p key={`${e.day}-${i}`} className={`k-${e.kind}`}>
          <time>{shortDate(e.date)}</time>
          {e.text}
        </p>
      ))}
    </section>
  );
}

export function CardIndex({ g }: { g: GameState }) {
  const select = useDesk((s) => s.select);
  const selectedId = useDesk((s) => s.selectedId);
  const reveal = useDesk((s) => s.reveal);
  const toggleReveal = useDesk((s) => s.toggleReveal);
  const groups = useMemo(() => {
    const all = Object.values(g.characters).filter((c) => c.id !== g.meta.playerId);
    return SHOW_KINDS.map((k) => ({ k, people: all.filter((c) => c.kind === k).sort((a, b) => a.name.localeCompare(b.name)) })).filter((x) => x.people.length);
  }, [g.characters, g.meta.playerId]);
  return (
    <section className="cards" aria-label="Card index">
      <div className="cards-head">
        <h2>People</h2>
        <label className="reveal">
          <input type="checkbox" checked={reveal} onChange={toggleReveal} /> Show what you don't know
        </label>
      </div>
      <button className={selectedId === g.meta.playerId ? 'card on' : 'card'} onClick={() => select(g.meta.playerId)}>
        Your own file
      </button>
      {groups.map(({ k, people }) => (
        <div key={k} className="card-group">
          <h3>{KIND_LABEL[k]}</h3>
          {people.map((c) => (
            <button key={c.id} className={`card${selectedId === c.id ? ' on' : ''}${c.status !== 'active' ? ' gone' : ''}`} onClick={() => select(c.id)}>
              <span className="tab" style={{ background: c.partyId ? g.parties[c.partyId]?.colour : 'transparent' }} aria-hidden="true" />
              {c.name}
            </button>
          ))}
        </div>
      ))}
    </section>
  );
}

export function Telex({ g }: { g: GameState }) {
  const choose = useDesk((s) => s.choose);
  const p = g.pending.find((x) => x.interrupt) ?? g.pending[0];
  if (!p) return null;
  const st = findStorylet(getPack(g.meta.countryId).storylets, p.storyletId);
  return (
    <section className="telex" aria-label="Decision waiting" key={p.id}>
      <h2>{p.title}</h2>
      <p>{p.text}</p>
      <ol>
        {st?.choices.map((ch, i) => {
          const cost = choiceCost(g, ch);
          const allowed = !ch.requires || ch.requires(g, p.cast);
          const affordable = g.stats.ap >= cost.ap && g.stats.politicalCapital - cost.pc >= PC_FLOOR;
          const label = renderTemplate(ch.label, g, p.cast);
          const costText = [cost.ap ? `${cost.ap} ${cost.ap === 1 ? 'slot' : 'slots'}` : '', cost.pc ? `${cost.pc} capital` : ''].filter(Boolean).join(', ');
          const isDefault = i === (st.defaultChoice ?? st.choices.length - 1);
          if (!allowed) return null;
          return (
            <li key={i}>
              <button disabled={!affordable} onClick={() => choose(p.id, i)}>
                {label}{' '}
                <small>
                  {costText || 'Free'}
                  {isDefault ? `. Happens by default in ${Math.max(0, p.expiresDay - g.meta.day)} days` : ''}
                  {!affordable ? `. You cannot afford it: ${g.stats.ap} slots and ${Math.floor(g.stats.politicalCapital)} capital left` : ''}
                </small>
              </button>
            </li>
          );
        })}
      </ol>
      {g.pending.length > 1 && <p className="more">{g.pending.length - 1} more waiting underneath.</p>}
    </section>
  );
}

export function Files({ g }: { g: GameState }) {
  const select = useDesk((s) => s.select);
  const open = Object.values(g.scandals).filter((s) => s.stage !== 'resolved');
  return (
    <section className="files" aria-label="Open scandals">
      <h2>Open files</h2>
      {open.length === 0 && <p className="empty">No open stories. Enjoy it.</p>}
      {open.map((sc) => {
        const idx = STAGES.indexOf(sc.stage);
        return (
          <button key={sc.id} className="file" onClick={() => select(sc.subjectId)}>
            <h4>{sc.title}</h4>
            <div className="stages" aria-label={`Stage ${idx + 1} of 5: ${STAGE_LABEL[sc.stage]}`}>
              {STAGES.map((st, i) => (
                <i key={st} className={i <= idx ? 'on' : undefined} />
              ))}
            </div>
            <div className="meta">
              <span>
                {g.characters[sc.subjectId]?.name ?? 'Unknown'}, {STAGE_LABEL[sc.stage].toLowerCase()}, heat {sc.heat.toFixed(0)}
              </span>
              <span>evidence {sc.evidence.toFixed(2)}</span>
            </div>
            {sc.coverUps > 0 && <span className="stamp small">{sc.coverUps === 1 ? 'Buried once' : `Buried ${sc.coverUps} times`}</span>}
          </button>
        );
      })}
    </section>
  );
}

export function Docket({ g }: { g: GameState }) {
  const items = [...g.queue].sort((a, b) => a.fireDay - b.fireDay).slice(0, 8);
  return (
    <section className="docket" aria-label="Consequences waiting">
      <h2>Sealed, waiting to open</h2>
      {items.length === 0 && <p className="empty">Nothing is waiting for you. Yet.</p>}
      {items.map((q) => {
        const days = q.fireDay - g.meta.day;
        const names = Object.values(q.cast)
          .map((id) => g.characters[id]?.name)
          .filter(Boolean)
          .join(', ');
        const describe = (e: (typeof q.effects & object)[number]): string => {
          if ('log' in e) return renderTemplate(e.log, g, q.cast);
          if ('stat' in e) return `${e.stat === 'leadershipSecurity' ? 'party backing' : e.stat} ${e.delta > 0 ? '+' : ''}${e.delta}`;
          if ('memory' in e) return `a ${MEMORY_LABEL[e.memory].toLowerCase()} that will be remembered`;
          if ('flag' in e) return 'a reckoning';
          return 'something you set in motion';
        };
        const what = q.storylet ? 'A storyline returns' : (q.effects ?? []).map(describe).filter((x, i, a) => a.indexOf(x) === i).join('; ');
        return (
          <div key={q.id} className="envelope">
            <span className="seal">{days}</span>
            <b>{what}</b>
            {names && <br />}
            {names && <span>Concerns {names}</span>}
            <br />
            <span className="when">Opens in {days} {days === 1 ? 'day' : 'days'}</span>
          </div>
        );
      })}
    </section>
  );
}

export function Slip({ g }: { g: GameState }) {
  const e = g.economy;
  const b = g.powerBases;
  const rows: [string, string][] = [
    ['Growth', `${e.gdpGrowth.toFixed(1)}%`],
    ['Inflation', `${e.inflation.toFixed(1)}%`],
    ['Unemployment', `${e.unemployment.toFixed(1)}%`],
    ['Debt', `${e.debtToGdp.toFixed(0)}% of GDP`],
    ['Treasury', money(g.stats.treasury)],
  ];
  const bases: [string, number][] = [
    ['Army', b.army],
    ['Police', b.police],
    ['Elites', b.elites],
    ['Street', b.street],
    ['Abroad', b.foreign],
  ];
  return (
    <section className="slip" aria-label="Economy and loyalties">
      <h2>Figures</h2>
      <dl>
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <h3>Who stands with you</h3>
      {bases.map(([k, v]) => (
        <div key={k} className="gauge">
          <span>{k}</span>
          <i style={{ width: `${v}%` }} />
          <b>{v.toFixed(0)}</b>
        </div>
      ))}
      {g.regime.type !== 'democracy' && <span className="stamp small regime">{g.regime.type === 'emergency' ? 'Emergency' : g.regime.type === 'junta' ? 'Military rule' : g.regime.type === 'dictatorship' ? 'Decree' : 'Provisional'}</span>}
    </section>
  );
}

export function CrisisBoard({ g }: { g: GameState }) {
  const select = useDesk((s) => s.select);
  const open = Object.values(g.crises).filter((c) => c.outcome === null);
  if (open.length === 0) return null;
  return (
    <section className="board" aria-label="Crises">
      <h2>Crises</h2>
      {open.map((c) => {
        const m = c.ministerId ? g.characters[c.ministerId] : undefined;
        return (
          <div key={c.id} className="crisis">
            <h4>{c.title}</h4>
            <div className="gauge">
              <span>Response</span>
              <i style={{ width: `${c.response * 100}%`, background: c.response >= 0.5 ? 'var(--good)' : 'var(--void)' }} />
              <b>{Math.round(c.response * 100)}</b>
            </div>
            <p className="meta">
              Day {g.meta.day - c.startedDay + 1}
              {c.endsDay !== null ? `, eases in about ${Math.max(0, c.endsDay - g.meta.day)} days.` : ', no end in sight.'}
              {m ? (
                <>
                  {' '}
                  <button className="inline" onClick={() => select(m.id)}>
                    {m.name}
                  </button>{' '}
                  in charge
                </>
              ) : null}
            </p>
          </div>
        );
      })}
    </section>
  );
}
