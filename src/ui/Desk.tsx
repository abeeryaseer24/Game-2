/** The duty desk: brass rail, room tabs, and the room in front of you. */
import { useState } from 'react';
import type { GameState } from '../engine';
import { ActionTray } from './ActionTray';
import { AgenciesRoom } from './AgenciesRoom';
import { CabinetRoom } from './CabinetRoom';
import { CampaignRoom } from './CampaignRoom';
import { Epilogue } from './Epilogue';
import { CongressRoom } from './CongressRoom';
import { Dossier } from './Dossier';
import { ENDING_LABEL, longDate, money } from './format';
import { CardIndex, CrisisBoard, Docket, Files, Slip, Telex, Wire } from './panels';
import { PhoneRoom } from './PhoneRoom';
import { PressRoom } from './PressRoom';
import { SituationRoom } from './SituationRoom';
import { SocietyRoom } from './SocietyRoom';
import { TreasuryRoom } from './TreasuryRoom';
import { useDesk } from './store';

export type Room = 'desk' | 'cabinet' | 'congress' | 'treasury' | 'agencies' | 'society' | 'press' | 'phone' | 'situation' | 'campaign';

const ROOMS: { id: Room; label: string }[] = [
  { id: 'desk', label: 'Desk' },
  { id: 'cabinet', label: 'Cabinet' },
  { id: 'congress', label: 'Congress' },
  { id: 'treasury', label: 'Treasury' },
  { id: 'agencies', label: 'Agencies' },
  { id: 'society', label: 'Society' },
  { id: 'press', label: 'Press' },
  { id: 'phone', label: 'Phone' },
  { id: 'situation', label: 'Situation' },
  { id: 'campaign', label: 'Campaign' },
];

function Plate({ label, value, down }: { label: string; value: string; down?: boolean }) {
  return (
    <div className="plate">
      <span>{label}</span>
      <b className={down ? 'down' : undefined}>{value}</b>
    </div>
  );
}

function Rail({ g }: { g: GameState }) {
  const skip = useDesk((s) => s.skip);
  const quit = useDesk((s) => s.quit);
  const me = g.characters[g.meta.playerId]!;
  const party = g.parties[g.meta.playerPartyId]!;
  const blocked = g.pending.some((p) => p.interrupt);
  const ended = g.meta.ended;
  const head = g.meta.role === 'head';
  return (
    <header className="rail">
      <div className="date">
        {longDate(g.meta.date)}
        <small>
          Day {g.meta.day} · {party.shortName} · {me.post ?? me.title}
        </small>
      </div>
      <div className="plates" aria-label="Headline figures">
        <Plate label={head ? 'Approval' : 'Party poll'} value={`${g.stats.approval.toFixed(1)}%`} down={g.stats.approval < 40} />
        <Plate label="Stability" value={g.stats.stability.toFixed(0)} down={g.stats.stability < 40} />
        {head && <Plate label="Treasury" value={money(g.stats.treasury)} down={g.stats.treasury < 0} />}
        <Plate label="Capital" value={g.stats.politicalCapital.toFixed(0)} down={g.stats.politicalCapital < 0} />
        <Plate label="Time left" value={`${g.stats.ap} of 10`} />
        <Plate label="Backing" value={g.stats.leadershipSecurity.toFixed(0)} down={g.stats.leadershipSecurity < 30} />
        {head ? <Plate label="Army" value={g.powerBases.army.toFixed(0)} /> : <Plate label="Street" value={g.powerBases.street.toFixed(0)} />}
      </div>
      <div className="controls">
        {ended ? (
          <>
            <span className="hold">{ENDING_LABEL[ended.reason] ?? ended.reason}</span>
            <button onClick={quit}>New run</button>
          </>
        ) : (
          <>
            {blocked && <span className="hold">A decision is waiting</span>}
            <button disabled={blocked} onClick={() => skip('day')}>Next day</button>
            <button disabled={blocked} onClick={() => skip('week')}>Skip week</button>
            <button disabled={blocked} onClick={() => skip('month')}>Skip month</button>
          </>
        )}
      </div>
    </header>
  );
}

function Notice() {
  const notice = useDesk((s) => s.notice);
  const dismiss = useDesk((s) => s.dismiss);
  if (!notice) return null;
  return (
    <div className="notice" role="status">
      {notice}
      <button onClick={dismiss} aria-label="Dismiss">Dismiss</button>
    </div>
  );
}

export function Desk() {
  const g = useDesk((s) => s.game)!;
  const [room, setRoom] = useState<Room>('desk');
  return (
    <>
      <Rail g={g} />
      <nav className="rooms" aria-label="Rooms">
        {ROOMS.map((r) => (
          <button key={r.id} className={room === r.id ? 'room on' : 'room'} aria-current={room === r.id ? 'page' : undefined} onClick={() => setRoom(r.id)}>
            {r.label}
          </button>
        ))}
      </nav>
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
          ) : room === 'campaign' ? (
            <CampaignRoom g={g} />
          ) : null}
        </div>
        <aside className="col-right">
          <Telex g={g} />
          <CrisisBoard g={g} />
          <Files g={g} />
          <Docket g={g} />
          <Slip g={g} />
        </aside>
      </main>
    </>
  );
}
