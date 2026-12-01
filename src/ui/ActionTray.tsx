/** The out-tray: every action you can take, grouped, with the pickers each one needs. */
import { useMemo, useState } from 'react';
import { getPack, listActions, type ActionGroup, type GameState, type ParamSpec } from '../engine';
import { useDesk } from './store';

const GROUPS: { id: ActionGroup; label: string }[] = [
  { id: 'people', label: 'People' },
  { id: 'media', label: 'Press' },
  { id: 'money', label: 'Money' },
  { id: 'covert', label: 'Covert' },
  { id: 'street', label: 'Street' },
  { id: 'state', label: 'The state' },
  { id: 'campaign', label: 'Campaign' },
  { id: 'congress', label: 'Congress' },
  { id: 'world', label: 'World' },
];

function options(g: GameState, p: ParamSpec): { id: string; label: string }[] {
  const me = g.meta.playerId;
  switch (p.kind) {
    case 'character':
      return Object.values(g.characters)
        .filter((c) => c.id !== me && c.status === 'active')
        .filter((c) => !p.kinds || p.kinds.includes(c.kind))
        .filter((c) => !p.ownPostHolders || (c.partyId === g.meta.playerPartyId && c.post !== null && c.kind === 'minister'))
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((c) => ({ id: c.id, label: `${c.name}, ${c.post ?? c.title}` }));
    case 'fact':
      return Object.values(g.facts)
        .filter((f) => !f.public && (!p.knownSecret || f.knownBy.includes(me)) && f.subjectId !== me)
        .map((f) => ({ id: f.id, label: f.summary }));
    case 'scandal':
      return Object.values(g.scandals)
        .filter((s) => s.stage !== 'resolved')
        .filter((s) => !p.ownOpen || s.subjectId === me || g.characters[s.subjectId]?.partyId === g.meta.playerPartyId)
        .map((s) => ({ id: s.id, label: s.title }));
    case 'company':
      return Object.values(g.companies)
        .filter((c) => c.status === 'private')
        .map((c) => ({ id: c.id, label: `${c.name} (${g.characters[c.ownerId]?.name ?? 'unknown owner'})` }));
    case 'outlet':
      return Object.values(g.outlets)
        .filter((o) => !o.banned)
        .map((o) => ({ id: o.id, label: o.name }));
    case 'unit':
      return getPack(g.meta.countryId)
        .units.slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((u) => ({ id: u.id, label: `${u.name} (${u.ev})` }));
    case 'group':
      return Object.values(g.campaign.groups).map((x) => ({ id: x.id, label: x.name }));
    case 'bill':
      return getPack(g.meta.countryId).bills.map((b) => ({ id: b.id, label: b.title }));
    case 'billState':
      return Object.values(g.bills)
        .filter((b) => b.stage === 'house' || b.stage === 'senate' || b.stage === 'president')
        .map((b) => ({ id: b.id, label: getPack(g.meta.countryId).bills.find((d) => d.id === b.billId)?.title ?? b.billId }));
    case 'order':
      return getPack(g.meta.countryId).orders.map((o) => ({ id: o.id, label: o.title }));
    case 'nation':
      return Object.values(g.nations).map((n) => ({ id: n.id, label: n.name }));
    case 'approach':
      return ['compliment', 'ask', 'threaten', 'promise', 'insult'].map((a) => ({ id: a, label: a[0]!.toUpperCase() + a.slice(1) }));
    case 'line':
      return g.budget ? [...Object.keys(g.budget.revenue), ...Object.keys(g.budget.spending)].filter((k) => k !== 'interest').map((k) => ({ id: k, label: k })) : [];
    case 'agency':
      return Object.values(g.agencies).map((a) => ({ id: a.id, label: a.name }));
    case 'member':
      return g.legislature.members.map((m) => ({ id: m.id, label: `${m.name} (${m.state})` }));
    case 'bloc':
      return (getPack(g.meta.countryId).blocs ?? []).map((b) => ({ id: b.id, label: b.label }));
    case 'issue':
      return (getPack(g.meta.countryId).issues ?? []).map((i) => ({ id: i.id, label: i.label }));
    case 'promise':
      return g.promises.filter((x) => !x.fulfilled).map((x) => ({ id: x.id, label: `${x.key}, to ${g.characters[x.to]?.name ?? 'someone'}` }));
    default:
      return [];
  }
}

export function ActionTray({ g }: { g: GameState }) {
  const act = useDesk((s) => s.act);
  const selectedId = useDesk((s) => s.selectedId);
  const actions = useMemo(() => listActions(g), [g]);
  const groups = GROUPS.filter((gr) => actions.some((a) => a.group === gr.id && a.reason !== 'Not available in your current role.'));
  const [group, setGroup] = useState<ActionGroup>('people');
  const [actionId, setActionId] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, unknown>>({});

  const current = actions.find((a) => a.id === actionId);
  const inGroup = actions.filter((a) => a.group === group && a.reason !== 'Not available in your current role.');

  const pick = (id: string) => {
    setActionId(id);
    const a = actions.find((x) => x.id === id);
    const init: Record<string, unknown> = {};
    for (const p of a?.params ?? []) {
      if (p.kind === 'character' && selectedId && options(g, p).some((o) => o.id === selectedId)) init[p.key] = selectedId;
      if (p.kind === 'days') init[p.key] = 60;
      if (p.kind === 'money') init[p.key] = 5;
      if (p.kind === 'toggle') init[p.key] = false;
    }
    setValues(init);
  };

  const submit = () => {
    if (!current) return;
    if (act({ type: current.id, params: values })) setActionId(null);
  };

  return (
    <section className="tray" aria-label="Actions">
      <div className="tray-tabs" role="tablist">
        {groups.map((gr) => (
          <button key={gr.id} role="tab" aria-selected={group === gr.id} className={group === gr.id ? 'on' : undefined} onClick={() => { setGroup(gr.id); setActionId(null); }}>
            {gr.label}
          </button>
        ))}
      </div>
      <div className="tray-body">
        <ul className="tray-list">
          {inGroup.map((a) => (
            <li key={a.id}>
              <button className={`${actionId === a.id ? 'on' : ''}${a.dark ? ' dark' : ''}`} disabled={!a.available} title={a.reason ?? undefined} onClick={() => pick(a.id)}>
                {a.label}
                <small>
                  {a.cost.ap} time{a.cost.pc ? ` · ${a.cost.pc} capital` : ''}
                </small>
              </button>
            </li>
          ))}
        </ul>
        {current && (
          <form className="tray-form" onSubmit={(e) => { e.preventDefault(); submit(); }}>
            <h3>{current.label}</h3>
            {current.params.length === 0 && <p>No details needed.</p>}
            {current.params.map((p) => {
              const set = (v: unknown) => setValues((x) => ({ ...x, [p.key]: v }));
              if (p.kind === 'toggle')
                return (
                  <label key={p.key} className="check">
                    <input type="checkbox" checked={Boolean(values[p.key])} onChange={(e) => set(e.target.checked)} /> {p.label}
                  </label>
                );
              if (p.kind === 'text')
                return (
                  <label key={p.key}>
                    <span>{p.label}</span>
                    <input value={String(values[p.key] ?? '')} onChange={(e) => set(e.target.value)} placeholder="a seat on the committee" />
                  </label>
                );
              if (p.kind === 'money')
                return (
                  <label key={p.key}>
                    <span>{p.label}</span>
                    <input type="number" min={1} step={1} value={Number(values[p.key] ?? 5)} onChange={(e) => set(Number(e.target.value))} />
                  </label>
                );
              if (p.kind === 'days')
                return (
                  <label key={p.key}>
                    <span>{p.label}</span>
                    <input type="number" min={1} max={720} value={Number(values[p.key] ?? 60)} onChange={(e) => set(Number(e.target.value))} />
                  </label>
                );
              const opts = options(g, p);
              return (
                <label key={p.key}>
                  <span>{p.label}</span>
                  <select value={String(values[p.key] ?? '')} onChange={(e) => set(e.target.value)}>
                    <option value="">{opts.length ? 'Choose…' : 'Nothing to choose'}</option>
                    {opts.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
              );
            })}
            <button type="submit" className="primary">
              {current.label}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
