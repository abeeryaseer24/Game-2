/** The form: the bar (date, week, time, capital, clock), headline figures, rooms, and the standing band for emergencies and wars. */
import { useState } from 'react';
import { emergencyDaysLeft, openWars, spanDays, WAR, type GameState } from '../engine';
import { ActionTray } from './ActionTray';
import { AgenciesRoom } from './AgenciesRoom';
import { CabinetRoom } from './CabinetRoom';
import { CampaignRoom } from './CampaignRoom';
import { Epilogue } from './Epilogue';
import { CongressRoom } from './CongressRoom';
import { Dossier } from './Dossier';
import { ENDING_LABEL, longDate, money, shortDate } from './format';
import { CardIndex, CrisisBoard, Docket, Files, Slip, Telex, Wire } from './panels';
import { PhoneRoom } from './PhoneRoom';
import { PressRoom } from './PressRoom';
import { SituationRoom } from './SituationRoom';
import { SocietyRoom } from './SocietyRoom';
import { TreasuryRoom } from './TreasuryRoom';
import { StatesRoom } from './StatesRoom';
import { Calendar, Morning, Saves } from './Morning';
import { useDesk } from './store';

export type Room = 'desk' | 'cabinet' | 'congress' | 'treasury' | 'agencies' | 'society' | 'press' | 'phone' | 'situation' | 'campaign' | 'states';

const ROOMS: { id: Room; label: string }[] = [
  { id: 'desk', label: 'Desk' },
  { id: 'situation', label: 'Situation Room' },
  { id: 'treasury', label: 'Treasury' },
  { id: 'congress', label: 'Congress' },
  { id: 'states', label: 'States' },
  { id: 'cabinet', label: 'Cabinet' },
  { id: 'phone', label: 'World' },
  { id: 'agencies', label: 'Agencies' },
  { id: 'campaign', label: 'Campaign' },
  { id: 'press', label: 'Press' },
  { id: 'society', label: 'Society' },
];

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Monday to Sunday with today marked. */
function Week({ g }: { g: GameState }) {
  const dow = (new Date(`${g.meta.date}T00:00:00Z`).getUTCDay() + 6) % 7;
  return (
    <div className="week">
      <div className="days" aria-label={`Day ${dow + 1} of the week`}>
        {WEEKDAYS.map((d, i) => (
          <span key={i} className={i < dow ? 'past' : i === dow ? 'today' : undefined}>
            {d}
          </span>
        ))}
      </div>
    </div>
  );
}

export function ModeSwitch() {
  const mode = useDesk((s) => s.mode);
  const toggle = useDesk((s) => s.toggleMode);
  return (
    <button className="mode" onClick={toggle} aria-pressed={mode === 'dark'}>
      {mode === 'dark' ? 'Day colours' : 'Night colours'}
    </button>
  );
}

function Bar({ g }: { g: GameState }) {
  const skip = useDesk((s) => s.skip);
  const quit = useDesk((s) => s.quit);
  const toggleSaves = useDesk((s) => s.toggleSaves);
  const me = g.characters[g.meta.playerId]!;
  const party = g.parties[g.meta.playerPartyId]!;
  const debating = g.campaign.debate !== null;
  const blocked = g.pending.some((p) => p.interrupt) || debating;
  const ended = g.meta.ended;
  const monday = addDays(g.meta.date, spanDays('week', g.meta.date));
  const firstOfMonth = addDays(g.meta.date, spanDays('month', g.meta.date));
  return (
    <header className="bar">
      <div className="when">
        <h1>{longDate(g.meta.date)}</h1>
        <p>
          {me.post ?? me.title}, {party.shortName}. Day {g.meta.day + 1} of the run.
        </p>
      </div>
      <Week g={g} />
      <div className="controls">
        <ModeSwitch />
        <button className="mode" onClick={toggleSaves}>Saves</button>
        {ended ? (
          <>
            <span className="hold">{ENDING_LABEL[ended.reason] ?? ended.reason}</span>
            <button className="go" onClick={quit}>Start a new run</button>
          </>
        ) : (
          <>
            {blocked && <span className="hold">{debating ? 'You are on the debate stage: answer in the Campaign room.' : 'A decision on the right needs your answer first.'}</span>}
            <button className="go" disabled={blocked} onClick={() => skip('day')}>Next day</button>
            <button disabled={blocked} onClick={() => skip('week')}>To {shortDate(monday)}</button>
            <button disabled={blocked} onClick={() => skip('month')}>To {shortDate(firstOfMonth)}</button>
          </>
        )}
      </div>
    </header>
  );
}

function Figures({ g }: { g: GameState }) {
  const head = g.meta.role === 'head';
  const s = g.stats;
  const rows: { label: string; value: string; down?: boolean }[] = [
    { label: head ? 'Approval' : 'Party poll', value: `${s.approval.toFixed(1)}%`, down: s.approval < 40 },
    { label: 'Party backing', value: s.leadershipSecurity.toFixed(0), down: s.leadershipSecurity < 30 },
    { label: 'Stability', value: s.stability.toFixed(0), down: s.stability < 40 },
    ...(head ? [{ label: 'Treasury balance', value: money(s.treasury), down: s.treasury < 0 }] : []),
    { label: 'Growth', value: `${g.economy.gdpGrowth.toFixed(1)}%`, down: g.economy.gdpGrowth < 0 },
    { label: 'Inflation', value: `${g.economy.inflation.toFixed(1)}%`, down: g.economy.inflation > 4 },
    ...(head ? [{ label: 'Readiness', value: g.defense.readiness.toFixed(0), down: g.defense.readiness < 40 }] : [{ label: 'Street', value: g.powerBases.street.toFixed(0) }]),
  ];
  return (
    <div className="figures" aria-label="Headline figures">
      {rows.map((r) => (
        <div key={r.label}>
          <span>{r.label}</span>
          <b className={r.down ? 'down' : undefined}>{r.value}</b>
        </div>
      ))}
    </div>
  );
}

/** States that must never disappear from view: an emergency's clock, a war's toll. */
function Standing({ g, go }: { g: GameState; go: (r: Room) => void }) {
  const act = useDesk((s) => s.act);
  const head = g.meta.role === 'head';
  const left = emergencyDaysLeft(g);
  const wars = openWars(g);
  const r = g.regime;
  if (left === null && wars.length === 0 && r.type === 'democracy' && !r.electionsSuspended) return null;
  return (
    <div className="standing" role="status">
      {left !== null && (
        <div>
          <b>State of emergency</b>
          <span>
            Lapses in {left} {left === 1 ? 'day' : 'days'} unless extended.{' '}
            {(r.extensions ?? 0) === 0 ? 'Not yet extended.' : `Extended ${r.extensions} ${r.extensions === 1 ? 'time' : 'times'}.`}
            {r.electionsSuspended ? ' Elections are suspended.' : ''}
          </span>
          {head && (
            <span className="acts">
              <button onClick={() => act({ type: 'liftEmergency' })}>Lift it now</button>
              <button className="dark" onClick={() => act({ type: 'extendEmergency' })}>Extend 90 days</button>
              {r.electionsSuspended && <button onClick={() => act({ type: 'restoreElections' })}>Restore elections</button>}
            </span>
          )}
        </div>
      )}
      {(r.type === 'dictatorship' || r.type === 'revolutionary' || r.type === 'junta') && (
        <div>
          <b>{r.type === 'junta' ? 'Military rule' : r.type === 'dictatorship' ? 'Rule by decree' : 'Provisional government'}</b>
          <span>Since day {r.since + 1}. {r.type === 'junta' ? 'The generals will hand back power when the pressure is great enough.' : 'The constitution can be restored at any time.'}</span>
          {head && r.type !== 'junta' && (
            <span className="acts">
              <button onClick={() => act({ type: 'restoreConstitution' })}>Restore the constitution</button>
            </span>
          )}
        </div>
      )}
      {wars.map((w) => (
        <div key={w.id}>
          <b>At war with {g.nations[w.nationId]?.name}</b>
          <span>
            {WAR.levelName[w.level]}, day {g.meta.day - w.startedDay + 1}. {w.casualties.toLocaleString('en-US')} American dead, {money(w.spent)} spent.
            {w.authorized ? ' Authorised by Congress.' : ' Not authorised by Congress.'}
            {w.withdrawBy !== null ? ` Congress has ordered withdrawal in ${w.withdrawBy - g.meta.day} days.` : ''}
          </span>
          <span className="acts">
            <button onClick={() => go('situation')}>Open the war room</button>
          </span>
        </div>
      ))}
    </div>
  );
}

function Notice() {
  const notice = useDesk((s) => s.notice);
  const dismiss = useDesk((s) => s.dismiss);
  if (!notice) return null;
  return (
    <div className="notice" role="status">
      {notice}
      <button onClick={dismiss}>Dismiss</button>
    </div>
  );
}

export function Desk() {
  const g = useDesk((s) => s.game)!;
  const [room, setRoom] = useState<Room>('desk');
  const flagged: Partial<Record<Room, boolean>> = {
    situation: openWars(g).length > 0 || Object.values(g.crises).some((c) => c.outcome === null),
    congress: (g.removals ?? []).some((x) => x.outcome === null) || Object.values(g.bills).some((b) => b.stage === 'president'),
    campaign: g.campaign.debate !== null,
    states: g.aidRequests.some((a) => a.status === 'open'),
  };
  return (
    <>
      <Bar g={g} />
      <Figures g={g} />
      <nav className="rooms" aria-label="Rooms">
        {ROOMS.map((r) => (
          <button key={r.id} className={room === r.id ? 'room on' : 'room'} aria-current={room === r.id ? 'page' : undefined} onClick={() => setRoom(r.id)}>
            {r.label}
            {flagged[r.id] && <span className="flag" aria-label="needs attention" />}
          </button>
        ))}
      </nav>
      <Standing g={g} go={setRoom} />
      <Notice />
      {g.meta.ended && (
        <div className="epilogue-wrap">
          <Epilogue g={g} />
        </div>
      )}
      <main className="desk">
        <div className="col-left">
          <Wire g={g} />
          <CardIndex g={g} />
        </div>
        <div className="col-mid">
          <Saves g={g} />
          <Morning g={g} />
          {room === 'desk' ? (
            <>
              <Dossier g={g} />
              <ActionTray g={g} />
            </>
          ) : room === 'society' ? (
            <SocietyRoom g={g} />
          ) : room === 'agencies' ? (
            <AgenciesRoom g={g} />
          ) : room === 'treasury' ? (
            <TreasuryRoom g={g} />
          ) : room === 'cabinet' ? (
            <CabinetRoom g={g} />
          ) : room === 'press' ? (
            <PressRoom g={g} />
          ) : room === 'phone' ? (
            <PhoneRoom g={g} />
          ) : room === 'situation' ? (
            <SituationRoom g={g} />
          ) : room === 'congress' ? (
            <CongressRoom g={g} />
          ) : room === 'states' ? (
            <StatesRoom g={g} />
          ) : (
            <CampaignRoom g={g} />
          )}
        </div>
        <aside className="col-right">
          <Telex g={g} />
          <Calendar g={g} />
          <CrisisBoard g={g} />
          <Files g={g} />
          <Docket g={g} />
          <Slip g={g} />
        </aside>
      </main>
    </>
  );
}
