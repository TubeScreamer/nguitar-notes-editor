import { writeSession } from '../core/session';
import { newSong, type Song, type Tab } from '../core/song';

/** Lines selected on the sheet: whole, or a box of characters across them. */
export interface Selection {
  mode: 'lines' | 'box';
  /** Where it began, and where it ends now. */
  from: number;
  to: number;
  left: number;
  right: number;
}

export const state = {
  song: newSong() as Song,
  /** The block the cursor is in. */
  active: 0,
  selection: null as Selection | null,
  /** Width for the next new tab; null until the owner has chosen one. */
  tabWidth: null as number | null,
  fretboard: true,
  stacking: false,
};

export const blocks = () => state.song.blocks;
export function activeTab(): Tab | null {
  const block = blocks()[state.active];
  return block?.type === 'tab' ? block : null;
}

const listeners: (() => void)[] = [];
export const onChange = (listener: () => void) => void listeners.push(listener);
/** Call after every change to the song or to how it is shown. */
export const changed = () => listeners.forEach((listener) => listener());

interface Snapshot {
  content: string;
  song: string;
  active: number;
}
const MAX_STEPS = 300;
let past: Snapshot[] = [];

/** Call before a change, so that it can be undone. */
export function remember(): void {
  const content = writeSession(state.song);
  if (past.at(-1)?.content === content) return;
  past.push({ content, song: JSON.stringify(state.song), active: state.active });
  if (past.length > MAX_STEPS) past.shift();
}

/** Goes back one change. The caller draws the sheet again. */
export function stepBack(): boolean {
  const now = writeSession(state.song);
  let step = past.pop();
  while (step?.content === now) step = past.pop();
  if (!step) return false;
  state.song = JSON.parse(step.song);
  state.active = Math.min(step.active, blocks().length - 1);
  state.selection = null;
  return true;
}

export const canUndo = () => past.length > 0;
export const forgetPast = () => void (past = []);
