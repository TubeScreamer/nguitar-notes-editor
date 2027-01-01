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
const MAX_STEPS = 1000;
const past: Snapshot[] = [];
const future: Snapshot[] = [];

const snapshot = (): Snapshot => ({ content: writeSession(state.song), song: JSON.stringify(state.song), active: state.active });

/** Call before a change, so that it can be undone. */
export function remember(): void {
  const now = snapshot();
  future.length = 0;
  if (past.at(-1)?.content === now.content) past.pop(); // only the cursor has moved since
  past.push(now);
  if (past.length > MAX_STEPS) past.shift();
}

/** Takes the next different state from one list and keeps the present one in the other. */
function step(from: Snapshot[], to: Snapshot[]): boolean {
  const now = snapshot();
  let next = from.pop();
  while (next?.content === now.content) next = from.pop();
  if (!next) return false;
  to.push(now);
  state.song = JSON.parse(next.song);
  state.active = Math.min(next.active, blocks().length - 1);
  state.selection = null;
  return true;
}

/** Go one change back or forward again. The caller draws the sheet. */
export const stepBack = () => step(past, future);
export const stepForward = () => step(future, past);
export const canUndo = () => past.length > 0;
export const canRedo = () => future.length > 0;

export function forgetPast(): void {
  past.length = 0;
  future.length = 0;
}
