import { parse, readSession, writeSession } from '../core/session';
import { toast } from './dom';
import { END, focusBlock, render } from './sheet';
import { blocks, changed, forgetPast, onChange, remember, state } from './state';

/** The session file the song belongs to. The id ties it to the file remembered in the browser. */
export interface SessionFile {
  id: string;
  name: string;
}

interface Kept {
  songId: string;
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
  /** Stays the same while a song is edited, and is new for every song that is opened. */
  songId: '',
  file: null as SessionFile | null,
  saved: '',
  /** Why changes are not kept: the browser refuses it, or this page is older than the one that wrote last. */
  problem: null as 'refused' | 'outdated' | null,
};

export const hasUnsavedChanges = () => writeSession(state.song) !== session.saved;

function apply(kept: Kept): boolean {
  const song = readSession(kept.session);
  if (!song) return false;
  state.song = song;
  state.tabWidth = kept.tabWidth ?? null;
  state.fretboard = kept.fretboard !== false;
  session.songId = kept.songId ?? '';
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
    session.problem = 'refused';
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
  if (isFollowing || session.problem === 'outdated') return;
  const { songId, file, saved } = session;
  const kept: Kept = { songId, session: writeSession(state.song), saved, file, tabWidth: state.tabWidth, fretboard: state.fretboard };
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
    session.problem = null;
  } catch {
    session.problem = 'refused';
  }
}

/** Starts keeping every change, and takes over changes made in another tab. */
export function startKeeping(): void {
  onChange(keep);
  addEventListener('storage', ({ key, newValue }) => {
    const kept = key === KEY && newValue ? (parse(newValue) as Kept | null) : null;
    if (!kept) return;
    const field = document.activeElement;
    const caret = field instanceof HTMLTextAreaElement && field.selectionStart < field.value.length ? field.selectionStart : END;
    isFollowing = true; // what the other tab wrote is not written back
    if (kept.songId === session.songId) remember();
    else forgetPast();
    if (apply(kept)) {
      state.selection = null;
      state.active = Math.min(state.active, blocks().length - 1);
      render();
      focusBlock(state.active, { caret, scroll: false });
    } else {
      session.problem = 'outdated'; // writing on would put this song over the newer one
      changed();
    }
    isFollowing = false;
  });
  addEventListener('beforeunload', (event) => {
    if (session.problem === 'refused' && hasUnsavedChanges()) event.preventDefault();
  });
}
