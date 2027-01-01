import { readSession, writeSession } from '../core/session';
import { exampleSong, newSong, tidyLine, type Song } from '../core/song';
import { hasUnsavedChanges, session, type SessionFile } from './autosave';
import { $, toast } from './dom';
import { rememberedFile, rememberFile, type Remembered } from './remembered-file';
import { END, fittingWidth, focusBlock, render } from './sheet';
import { blocks, changed, forgetPast, state } from './state';
import { tidyAll } from './tidy';

const EXTENSION = '.gnotes';
const FILE_TYPES = [{ description: 'Guitar notes session', accept: { 'application/x-guitar-notes': [EXTENSION] } }];
const isCancelled = (error: unknown) => error instanceof DOMException && error.name === 'AbortError';
const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

function suggestedName(): string {
  if (session.file) return session.file.name;
  const [title] = blocks();
  const name = title.type === 'tab' ? '' : title.text.replace(/[\\/:*?"<>|]/g, '').trim().replace(/^\.+/, '');
  return (name || 'song') + EXTENSION;
}

/** Shows a song as just opened: nothing to undo and nothing unsaved. */
function open(song: Song, file: SessionFile | null): void {
  song.blocks.forEach((_, index) => tidyLine(song, index));
  // all of it before anything is drawn and kept, so that a song is never kept with another song's file
  Object.assign(session, { songId: crypto.randomUUID(), file, saved: writeSession(song) });
  Object.assign(state, { song, selection: null, active: 0 });
  forgetPast();
  render();
  scrollTo(0, 0);
  focusBlock(0, { caret: END });
}

/** Asks about changes that would be lost. Returns whether the song may be replaced. */
async function mayReplace(): Promise<boolean> {
  while (hasUnsavedChanges()) {
    const answer = await ask();
    if (answer === 'replace') return true;
    const saved = answer === 'save' ? await saveSession() : null;
    if (saved === null) return false;
    if (saved === writeSession(state.song)) return true; // else the song was changed in another tab meanwhile
  }
  return true;
}

async function ask(): Promise<string> {
  const dialog = $<HTMLDialogElement>('#ask');
  const field = document.activeElement;
  const caret = field instanceof HTMLTextAreaElement ? field.selectionStart : 0;
  dialog.returnValue = '';
  dialog.showModal();
  await new Promise((resolve) => dialog.addEventListener('close', resolve, { once: true }));
  // Chrome gives the focus back to the line, but typing does nothing until the cursor is placed again
  if (field instanceof HTMLTextAreaElement) field.setSelectionRange(caret, caret);
  return dialog.returnValue;
}

export async function startNewSong(): Promise<void> {
  if (await mayReplace()) open(newSong(state.song.tuning), null);
}

export async function openExample(): Promise<void> {
  if (await mayReplace()) open(exampleSong(fittingWidth()), null);
}

/**
 * Saves to the song's file. Asks for a name the first time, or always when `asNew`.
 * Returns the text that was saved, or null when nothing was.
 */
export async function saveSession(asNew = false): Promise<string | null> {
  tidyAll();
  const text = writeSession(state.song);
  const { songId, file } = session;
  try {
    const known = asNew || !file ? null : await rememberedFile(file.id);
    if (!known && !window.showSaveFilePicker) return download(text);
    if (known) await checkFile(known);
    const handle = known?.handle ?? (await window.showSaveFilePicker!({ suggestedName: suggestedName(), types: FILE_TYPES }));
    await write(handle, text);
    const saved = { id: known?.id ?? crypto.randomUUID(), handle, modified: (await handle.getFile()).lastModified };
    toast(`Session saved in ${handle.name}`);
    // a dialog can stay open for long, and another song may be on the sheet by now
    if (session.songId === songId) {
      session.file = { id: saved.id, name: handle.name };
      session.saved = text;
      changed();
      await rememberFile(saved);
    }
    return text;
  } catch (error) {
    if (!isCancelled(error)) toast(`Not saved. ${reason(error)}`);
    return null;
  }
}

/** Makes sure the file may be written and still holds what the editor last saw in it. */
async function checkFile({ handle, modified }: Remembered): Promise<void> {
  if ((await handle.requestPermission({ mode: 'readwrite' })) !== 'granted') throw new Error(`Chrome was not allowed to change ${handle.name}.`);
  const now = await handle.getFile().catch(() => null); // a deleted file is simply written again
  if (now && now.lastModified !== modified) throw new Error(`${handle.name} was changed by something else. Load it to see those changes, or use Save Session As.`);
}

async function write(handle: FileSystemFileHandle, text: string): Promise<void> {
  const file = await handle.createWritable();
  await file.write(text);
  await file.close();
}

/** For browsers without a save dialog. The page cannot see whether it worked, so nothing is marked as saved. */
function download(text: string): string {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/x-guitar-notes' }));
  link.download = suggestedName();
  link.click();
  toast(`${link.download} goes to your downloads folder`);
  return text;
}

export async function loadSession(): Promise<void> {
  if (!window.showOpenFilePicker) return $<HTMLInputElement>('#pick').click();
  try {
    const [handle] = await window.showOpenFilePicker({ types: FILE_TYPES });
    await openFile(await handle.getFile(), handle);
  } catch (error) {
    if (!isCancelled(error)) toast(`Not loaded. ${reason(error)}`);
  }
}

async function openFile(file: File, handle: FileSystemFileHandle | null): Promise<void> {
  const song = readSession(await file.text());
  if (!song) return toast(`${file.name} is not a guitar notes session. Nothing was changed.`);
  if (!(await mayReplace())) return;
  const id = crypto.randomUUID();
  if (handle) await rememberFile({ id, handle, modified: file.lastModified });
  open(song, { id, name: file.name });
  toast(`Loaded ${file.name}`);
}

$<HTMLInputElement>('#pick').addEventListener('change', (event) => {
  const input = event.target as HTMLInputElement;
  const [file] = input.files ?? [];
  if (file) void openFile(file, null);
  input.value = '';
});
