/** The desk's single store: wraps engine state and dispatches engine calls. */
import { create } from 'zustand';
import { advance, createGame, step, type GameState, type LogEntry, type NewGameOptions, type PlayerAction, type Span } from '../engine';
import { loadSlot, saveSlot } from '../persist/saves';

const AUTOSAVE = 'autosave';

interface DeskState {
  game: GameState | null;
  selectedId: string | null;
  notice: string | null;
  /** Debug view: show secrets the player does not know. */
  reveal: boolean;
  recent: LogEntry[];
  start: (opts: NewGameOptions) => void;
  resume: () => Promise<boolean>;
  act: (a: PlayerAction) => boolean;
  choose: (pendingId: string, choice: number) => void;
  skip: (span: Span) => void;
  select: (id: string | null) => void;
  toggleReveal: () => void;
  dismiss: () => void;
  quit: () => void;
}

function persist(g: GameState): void {
  saveSlot(AUTOSAVE, g).catch(() => undefined);
}

export const useDesk = create<DeskState>((set, get) => ({
  game: null,
  selectedId: null,
  notice: null,
  reveal: false,
  recent: [],

  start: (opts) => {
    const game = createGame(opts);
    persist(game);
    set({ game, selectedId: game.meta.playerId, notice: null, recent: [] });
  },

  resume: async () => {
    const game = await loadSlot(AUTOSAVE).catch(() => null);
    if (!game) return false;
    set({ game, selectedId: game.meta.playerId, notice: null, recent: [] });
    return true;
  },

  act: (a) => {
    const g = get().game;
    if (!g) return false;
    const res = step(g, a);
    if (res.error) {
      set({ notice: res.error });
      return false;
    }
    persist(res.state);
    set({ game: res.state, notice: null, recent: res.log });
    return true;
  },

  choose: (pendingId, choice) => {
    get().act({ type: 'choose', params: { pendingId, choice } });
  },

  skip: (span) => {
    const g = get().game;
    if (!g) return;
    const res = advance(g, span);
    if (res.daysAdvanced === 0) {
      set({ notice: res.stoppedBy === 'pendingDecision' ? 'A decision is waiting on your desk.' : 'The run has ended.' });
      return;
    }
    persist(res.state);
    set({ game: res.state, notice: null, recent: res.log });
  },

  select: (id) => set({ selectedId: id }),
  toggleReveal: () => set((s) => ({ reveal: !s.reveal })),
  dismiss: () => set({ notice: null }),
  quit: () => set({ game: null, selectedId: null, notice: null, recent: [] }),
}));
