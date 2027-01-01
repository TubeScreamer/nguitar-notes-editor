import { readSession, writeSession } from '../core/session';
import { exampleSong, newSong, type Song } from '../core/song';
import { hasUnsavedChanges, session, type SessionFile } from './autosave';
import { $, toast } from './dom';
import { rememberedFile, rememberFile } from './remembered-file';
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
  state.song = song;
  state.selection = null;
  state.active = 0;
  forgetPast();
  render();
  tidyAll();
  session.file = file;
  session.saved = writeSession(state.song);
  changed();
  scrollTo(0, 0);
  focusBlock(0, { caret: END });
}

/** Asks about changes that would be lost. Returns whether the song may be replaced. */
async function mayReplace(): Promise<boolean> {
  if (!hasUnsavedChanges()) return true;
  const dialog = $<HTMLDialogElement>('#ask');
  const field = document.activeElement;
  const caret = field instanceof HTMLTextAreaElement ? field.selectionStart : 0;
  dialog.returnValue = '';
  dialog.showModal();
  await new Promise((resolve) => dialog.addEventListener('close', resolve, { once: true }));
  // Chrome gives the focus back to the line, but typing does nothing until the cursor is placed again
  if (field instanceof HTMLTextAreaElement) field.setSelectionRange(caret, caret);
  return dialog.returnValue === 'replace' || (dialog.returnValue === 'save' && (await saveSession()));
}

export async function startNewSong(): Promise<void> {
  if (await mayReplace()) open(newSong(state.song.tuning), null);
}

export async function openExample(): Promise<void> {
  if (await mayReplace()) open(exampleSong(fittingWidth()), null);
}

/** Saves to the song's file. Asks for a name the first time, or always when `asNew`. */
export async function saveSession(asNew = false): Promise<boolean> {
  tidyAll();
  const text = writeSession(state.song);
  let id = session.file?.id ?? '';
  let handle = asNew || !session.file ? null : await rememberedFile(session.file.id);
  if (handle && (await handle.requestPermission({ mode: 'readwrite' })) !== 'granted') {
    toast(`Not saved. Chrome was not allowed to change ${handle.name}.`);
    return false;
  }
  if (!handle) {
    if (!window.showSaveFilePicker) return download(text);
    try {
      handle = await window.showSaveFilePicker({ suggestedName: suggestedName(), types: FILE_TYPES });
    } catch (error) {
      if (!isCancelled(error)) toast(`Not saved. ${reason(error)}`);
      return false;
    }
    id = crypto.randomUUID();
  }
  try {
    const file = await handle.createWritable();
    await file.write(text);
    await file.close();
  } catch (error) {
    toast(`Not saved. ${reason(error)}`);
    return false;
  }
  await rememberFile(id, handle);
  session.file = { id, name: handle.name };
  session.saved = text;
  changed();
  toast(`Session saved in ${handle.name}`);
  return true;
}

/** For browsers without a save dialog. The page cannot see whether it worked, so nothing is marked as saved. */
function download(text: string): boolean {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/x-guitar-notes' }));
  link.download = suggestedName();
  link.click();
  toast(`${link.download} goes to your downloads folder`);
  return true;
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
  if (handle) await rememberFile(id, handle);
  open(song, { id, name: file.name });
  toast(`Loaded ${file.name}`);
}

$<HTMLInputElement>('#pick').addEventListener('change', (event) => {
  const input = event.target as HTMLInputElement;
  const [file] = input.files ?? [];
  if (file) void openFile(file, null);
  input.value = '';
});
