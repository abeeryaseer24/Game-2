/** The desk's single store: wraps engine state and dispatches engine calls. */
import { create } from 'zustand';
import { advance, createGame, step, type GameState, type LogEntry, type NewGameOptions, type PlayerAction, type Span } from '../engine';
import { loadSlot, saveSlot } from '../persist/saves';

const AUTOSAVE = 'autosave';

export type Mode = 'light' | 'dark';

const MODE_KEY = 'mandate-mode';

function initialMode(): Mode {
  try {
    const saved = localStorage.getItem(MODE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

interface DeskState {
  game: GameState | null;
  mode: Mode;
  toggleMode: () => void;
  selectedId: string | null;
  notice: string | null;
  /** Debug view: show secrets the player does not know. */
  reveal: boolean;
  recent: LogEntry[];
  /** The morning paper after a skip: what happened while the clock ran. */
  edition: { from: string; to: string; entries: LogEntry[] } | null;
  closeEdition: () => void;
  load: (g: GameState) => void;
  savesOpen: boolean;
  toggleSaves: () => void;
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
  mode: initialMode(),
  toggleMode: () =>
    set((s) => {
      const mode: Mode = s.mode === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(MODE_KEY, mode);
      } catch {
        /* private browsing: the choice lasts for this visit */
      }
      return { mode };
    }),
  selectedId: null,
  notice: null,
  reveal: false,
  recent: [],
  edition: null,
  closeEdition: () => set({ edition: null }),
  load: (game) => {
    persist(game);
    set({ game, selectedId: game.meta.playerId, notice: null, recent: [], edition: null, savesOpen: false });
  },
  savesOpen: false,
  toggleSaves: () => set((s) => ({ savesOpen: !s.savesOpen })),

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
    const edition = res.daysAdvanced >= 3 && res.log.length >= 2 ? { from: g.meta.date, to: res.state.meta.date, entries: res.log } : null;
    set({ game: res.state, notice: null, recent: res.log, edition });
  },

  select: (id) => set({ selectedId: id }),
  toggleReveal: () => set((s) => ({ reveal: !s.reveal })),
  dismiss: () => set({ notice: null }),
  quit: () => set({ game: null, selectedId: null, notice: null, recent: [] }),
}));
