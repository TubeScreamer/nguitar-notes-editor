import { parse, readSession, writeSession } from '../core/session';
import { toast } from './dom';
import { END, focusBlock, render } from './sheet';
import { blocks, forgetPast, onChange, state } from './state';

/** The session file the song belongs to. The id ties it to the file remembered in the browser. */
export interface SessionFile {
  id: string;
  name: string;
}

interface Kept {
  /** In the session format, so that every later version can read it. */
  session: string;
  /** The session as it was last opened or saved. */
  saved: string;
  file: SessionFile | null;
  tabWidth: number | null;
  fretboard: boolean;
}

// All pages opened from the disk share one storage. A freshly built page that is only being tried
// keeps its own song, away from the one in the installed editor.
const KEY = `nguitar-notes${location.pathname.includes('/dist/') ? '-trial' : ''}`;
const UNREADABLE_KEY = `${KEY}-unreadable`;

export const session = {
  file: null as SessionFile | null,
  saved: '',
  /** False when the browser does not let the page keep anything. */
  isKept: true,
};

export const hasUnsavedChanges = () => writeSession(state.song) !== session.saved;

function apply(kept: Kept): boolean {
  const song = readSession(kept.session);
  if (!song) return false;
  state.song = song;
  state.tabWidth = kept.tabWidth ?? null;
  state.fretboard = kept.fretboard !== false;
  session.file = kept.file ?? null;
  session.saved = kept.saved ?? '';
  return true;
}

/** Brings back the song from last time. Returns false when there is none. */
export function restore(): boolean {
  let text: string | null = null;
  try {
    text = localStorage.getItem(KEY);
  } catch {
    session.isKept = false;
  }
  if (!text) return false;
  const kept = parse(text) as Kept | null;
  if (kept && apply(kept)) return true;
  localStorage.setItem(UNREADABLE_KEY, text);
  toast('The song from last time could not be read. It was set aside, not deleted.');
  return false;
}

let isFollowing = false;

function keep(): void {
  if (isFollowing) return;
  const kept: Kept = { session: writeSession(state.song), saved: session.saved, file: session.file, tabWidth: state.tabWidth, fretboard: state.fretboard };
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
    session.isKept = true;
  } catch {
    session.isKept = false;
  }
}

/** Starts keeping every change, and takes over changes made in another tab. */
export function startKeeping(): void {
  onChange(keep);
  addEventListener('storage', ({ key, newValue }) => {
    const kept = key === KEY && newValue ? (parse(newValue) as Kept | null) : null;
    if (!kept) return;
    const isSameSong = kept.session === writeSession(state.song);
    const field = document.activeElement;
    const caret = field instanceof HTMLTextAreaElement && field.selectionStart < field.value.length ? field.selectionStart : END;
    isFollowing = true; // what the other tab wrote is not written back
    if (apply(kept)) {
      if (!isSameSong) forgetPast();
      state.selection = null;
      state.active = Math.min(state.active, blocks().length - 1);
      render();
      focusBlock(state.active, { caret, scroll: false });
    }
    isFollowing = false;
  });
}
