/** The personnel file for whoever is selected: identity first, then traits, memory, secrets and what you can do to them. */
import { decayedWeight, identityOf, type Character, type GameState } from '../engine';
import { MEMORY_LABEL, signed } from './format';
import { Portrait } from './Portrait';
import { useDesk } from './store';

const POSITIVE = new Set(['complimented', 'favour', 'promoted', 'promiseKept']);

const DISPOSITION: Record<string, string> = {
  devoted: 'Devoted to you',
  warm: 'Warm',
  neutral: 'Neutral',
  cool: 'Cool',
  hostile: 'Hostile',
  enemy: 'An enemy',
};

function status(g: GameState, c: Character): string | null {
  if (c.status === 'dead') return 'Deceased';
  if (c.status === 'detained') return 'In custody';
  if (c.status === 'exiled') return 'In exile';
  if (c.status === 'retired') return 'Out of office';
  if (c.id !== g.meta.playerId && c.goal.kind === 'becomeLeader') return 'Plotting against you';
  return null;
}

const QUICK: { id: string; label: string; params?: Record<string, unknown>; dark?: boolean; when?: (c: Character, g: GameState) => boolean }[] = [
  { id: 'praise', label: 'Praise them' },
  { id: 'rebuke', label: 'Rebuke in private', params: { publicly: false } },
  { id: 'rebuke', label: 'Rebuke in public', params: { publicly: true } },
  { id: 'courtTycoon', label: 'Court their money', when: (c) => c.kind === 'tycoon' },
  { id: 'sack', label: 'Fire them', when: (c, g) => c.kind === 'minister' && c.post !== null && c.partyId === g.meta.playerPartyId },
  { id: 'surveil', label: 'Have them watched', dark: true },
  { id: 'orderArrest', label: 'Have them arrested', dark: true },
];

export function Dossier({ g }: { g: GameState }) {
  const selectedId = useDesk((s) => s.selectedId) ?? g.meta.playerId;
  const reveal = useDesk((s) => s.reveal);
  const act = useDesk((s) => s.act);
  const select = useDesk((s) => s.select);
  const c = g.characters[selectedId] ?? g.characters[g.meta.playerId]!;
  const me = g.meta.playerId;
  const isMe = c.id === me;
  const party = c.partyId ? g.parties[c.partyId] : undefined;
  const id = identityOf(g, c);
  const st = status(g, c);
  const memories = c.memory.filter((m) => m.about === me).sort((a, b) => b.day - a.day);
  const facts = Object.values(g.facts).filter((f) => f.subjectId === c.id);
  const t = c.traits;
  const nation = Object.values(g.nations).find((n) => n.leaderId === c.id);

  return (
    <section className="dossier" aria-label="Selected file">
      <article className="sheet">
        <h2>{isMe ? 'Your file' : `File on ${c.name}`}</h2>
        {st && <span className="stamp">{st}</span>}
        <div className="who">
          <Portrait c={c} colour={party?.colour} />
          <div>
            <h1>{c.name}</h1>
            <p className="post">
              {c.post ?? c.title}
              {c.age ? `, ${c.age}` : ''}
            </p>
            {c.nickname && <p className="nick">The papers call {isMe ? 'you' : c.name.split(' ')[0]} “{c.nickname}”.</p>}
            {c.bio && <p className="bio">{c.bio}</p>}
          </div>
        </div>

        <div className="fields">
          <div className="field wide">
            <span>Who they are</span>
            <p>{id.archetype}</p>
          </div>
          <div className="field wide">
            <span>Backed by</span>
            <p>{id.backing}</p>
          </div>
          <div className="field full">
            <span>{isMe ? 'What you are for' : 'What they want'}</span>
            <p>{id.agenda}</p>
          </div>
          {!isMe && (
            <div className="field wide">
              <span>How they see you</span>
              <p>
                <b className={`disp ${id.disposition}`}>{DISPOSITION[id.disposition]}</b> ({signed(id.opinion)})
                {id.reasons.length > 0 && <>, because {id.reasons.join(', ')}.</>}
              </p>
            </div>
          )}
          {!isMe && (
            <div className="field wide">
              <span>What they can do to you</span>
              {id.leverage.length ? (
                <ul>
                  {id.leverage.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              ) : (
                <p>Little, for now.</p>
              )}
            </div>
          )}
          {nation && (
            <div className="field full">
              <span>Relations</span>
              <p>
                {nation.stance[0]!.toUpperCase() + nation.stance.slice(1)}, tension {Math.round(nation.tension)} of 100
                {nation.atWar ? ', at war with you' : nation.sanctioned ? ', under your sanctions' : nation.trade ? ', trade deal in force' : ''}.
              </p>
            </div>
          )}
          {(['ambition', 'loyalty', 'integrity', 'competence', 'temper', 'vanity', 'pragmatism', 'hawkishness'] as const).map((k) => (
            <div key={k} className="field">
              <span>{k[0]!.toUpperCase() + k.slice(1)}</span>
              <b>{Math.round(t[k] * 100)}</b>
            </div>
          ))}
        </div>

        {!isMe && (
          <>
            <h3>What they remember about you</h3>
            {memories.length === 0 ? (
              <p className="empty-ink">Nothing yet. You have not mattered to them, for good or ill.</p>
            ) : (
              <table className="ledger">
                <thead>
                  <tr>
                    <th>Day</th>
                    <th>What you did</th>
                    <th className="n">Weight now</th>
                    <th className="n">Half-life</th>
                  </tr>
                </thead>
                <tbody>
                  {memories.map((m, i) => (
                    <tr key={i}>
                      <td>{m.day + 1}</td>
                      <td>
                        <span className={`chit ${POSITIVE.has(m.kind) ? 'pos' : 'neg'}`}>{MEMORY_LABEL[m.kind]}</span>
                      </td>
                      <td className="n">{signed(decayedWeight(m, g.meta.day))}</td>
                      <td className="n">{m.halfLife.toLocaleString('en-US')} days</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}

        <h3>{isMe ? 'What could hurt you' : 'What is known about them'}</h3>
        {facts.length === 0 && <p className="empty-ink">Nothing on file, as far as anyone knows.</p>}
        <div className="secrets">
          {facts.map((f) => {
            const known = f.knownBy.includes(me) || f.public || isMe;
            const holders = f.knownBy.map((hid) => g.characters[hid]).filter((h): h is Character => Boolean(h));
            return (
              <p key={f.id}>
                <b className={f.public ? 'red' : undefined}>{f.public ? 'Public' : 'Secret'}:</b> {known || reveal ? f.summary : <span className="redact">{f.summary}</span>}. Severity {Math.round(f.severity * 10)} of 10, evidence {Math.round(f.evidence * 100)}%.
                {(isMe || reveal) && holders.length > 0 && (
                  <>
                    {' '}
                    Known to{' '}
                    {holders.map((h, i) => (
                      <span key={h.id}>
                        {i > 0 ? ', ' : ''}
                        <button className="inline" onClick={() => select(h.id)}>
                          {h.name}
                        </button>
                      </span>
                    ))}
                    .
                  </>
                )}
              </p>
            );
          })}
        </div>

        {!isMe && c.status === 'active' && (
          <div className="quick" role="group" aria-label={`Act on ${c.name}`}>
            {QUICK.filter((q) => !q.when || q.when(c, g)).map((q) => (
              <button key={q.label} className={q.dark ? 'dark' : undefined} onClick={() => act({ type: q.id, params: { targetId: c.id, ...q.params } })}>
                {q.label}
              </button>
            ))}
          </div>
        )}
      </article>
    </section>
  );
}
