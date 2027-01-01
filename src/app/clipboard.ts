import { clipItems, readClip, writeClip, type Clip } from '../core/clip';
import { asHtml, asText, songItems } from '../core/output';
import { kindOf, line, newTab, type Block } from '../core/song';
import { NO_LIMIT } from '../core/tab';
import { pasteCells } from '../core/tab-edit';
import { COMMAND, toast } from './dom';
import { deleteSelected, selectedChords, selectedClip } from './selection';
import { END, elementOf, focusBlock, render, repaint } from './sheet';
import { activeTab, blocks, changed, remember, state } from './state';
import { tidyAll } from './tidy';

/** Our own format on the clipboard, next to the formatted and the plain text for other programs. */
const OWN_TYPE = 'application/x-nguitar-notes';

/** What a button asked to copy; otherwise a copy takes what is selected. */
let requested: (() => void) | null = null;
let clipboard: DataTransfer | null = null;

function put(items: ReturnType<typeof clipItems>, clip?: Clip): void {
  clipboard!.setData('text/html', asHtml(items, state.song.tuning));
  clipboard!.setData('text/plain', asText(items, state.song.tuning));
  if (clip) clipboard!.setData(OWN_TYPE, writeClip(clip));
}

document.addEventListener('copy', (event) => onCopy(event));
document.addEventListener('cut', (event) => onCopy(event) && deleteSelected());

function onCopy(event: ClipboardEvent): boolean {
  const clip = requested ? null : selectedClip();
  if (!requested && !clip) return false; // text inside one line: the browser copies it
  event.preventDefault();
  clipboard = event.clipboardData;
  if (requested) requested();
  else put(clipItems(clip!), clip!);
  clipboard = null;
  if (clip) toast(`Copied. Go to where it should go and press ${COMMAND} V.`);
  return !!clip;
}

/** Copies through the browser's copy event, which also works in a page opened from the disk. */
function request(action: () => void): boolean {
  let done = false;
  requested = () => {
    action();
    done = true;
  };
  document.execCommand('copy');
  requested = null;
  return done;
}

export function copySong(): void {
  tidyAll();
  toast(request(() => put(songItems(state.song))) ? 'Whole song copied. Paste it into a Google Doc.' : 'The browser blocked copying.');
}

export function copySelection(onlyChords = false): boolean {
  const clip = onlyChords ? selectedChords() : selectedClip();
  const done = !!clip && request(() => put(clipItems(clip), clip));
  if (done) toast(`Copied. Go to where it should go and press ${COMMAND} V.`);
  return done;
}

/** Copies a whole tab, also while only some of its notes are selected. */
export function copyTab(index: number): boolean {
  const clip: Clip = { kind: 'lines', blocks: [blocks()[index]] };
  const done = request(() => put(clipItems(clip), clip));
  toast(done ? `Whole tab copied. Go to where it should go and press ${COMMAND} V.` : 'The browser blocked copying.');
  return done;
}

export const cutSelection = () => void (copySelection() && deleteSelected());

document.addEventListener('paste', (event) => {
  const clip = readClip(event.clipboardData?.getData(OWN_TYPE) ?? '');
  const text = event.clipboardData?.getData('text/plain') ?? '';
  if (clip) {
    event.preventDefault();
    return paste(clip);
  }
  if (event.target instanceof HTMLTextAreaElement || !text) return; // the browser puts it into the line
  event.preventDefault();
  if (activeTab() && !state.selection) return toast('Only notes copied in this editor can be pasted into a tab.');
  paste({ kind: 'lines', blocks: text.trimEnd().split(/\r?\n/).map((row) => line(row)) });
});

function paste(clip: Clip): void {
  remember();
  if (state.selection) {
    state.active = Math.max(state.selection.from, state.selection.to);
    state.selection = null;
  }
  if (clip.kind === 'cells') pasteNotes(clip);
  else if (clip.kind === 'lines') pasteLines(clip.blocks, clip.title);
  else if (state.active > 0 && isWordsAt(state.active)) pasteBox(clip);
  else pasteLines(clip.rows.map((row) => line(row.text, row.type)));
}

const isWordsAt = (index: number) => {
  const block = blocks()[index];
  return block.type !== 'tab' && !!block.text.trim();
};

function pasteNotes(clip: Clip & { kind: 'cells' }): void {
  const index = state.active;
  const tab = activeTab();
  if (tab) {
    pasteCells(tab, clip);
    repaint(index);
    return changed();
  }
  const added = newTab(NO_LIMIT);
  pasteCells(added, clip);
  added.width = state.tabWidth ?? added.width;
  Object.assign(added.cursor, { column: 0, row: 0 });
  place(index, [added]);
}

function pasteLines(copied: Block[], withTitle = false): void {
  if (copied.length) place(state.active, copied, withTitle);
}

/** Puts blocks after this one, or in its place when it is an empty line. An empty title takes a title, or the first line of all. */
function place(index: number, added: Block[], withTitle = false): void {
  const fitsTitle = withTitle || (blocks().length === 1 && added[0].type !== 'tab');
  const replaces = blocks()[index].type !== 'tab' && !isWordsAt(index) && (index > 0 || fitsTitle);
  const at = replaces ? index : index + 1;
  blocks().splice(at, replaces ? 1 : 0, ...added);
  render();
  focusBlock(at + added.length - 1, { caret: END });
}

/** Pastes a box into the lines around the cursor: chords into the chord line above, words into the words. */
function pasteBox({ rows, width }: Clip & { kind: 'box' }): void {
  const index = state.active;
  const caret = (elementOf(index) as HTMLTextAreaElement).selectionStart;
  const own = Math.max(0, rows.findIndex((row) => row.type === kindOf(state.song, index)));
  const insert = (at: number, type: 'text' | 'chords') => blocks().splice(at, 0, line('', type));
  let first = index;
  for (let r = own - 1; r >= 0; r--)
    if (first > 1 && kindOf(state.song, first - 1) === rows[r].type) first--;
    else insert(first, rows[r].type);
  rows.forEach((row, r) => {
    const at = first + r;
    if (!blocks()[at] || at === 0 || kindOf(state.song, at) !== row.type) insert(at, row.type);
    const target = blocks()[at];
    if (target.type === 'tab') return;
    const text = target.text.padEnd(caret);
    target.text = (text.slice(0, caret) + row.text.padEnd(width) + text.slice(caret)).trimEnd();
  });
  render();
  focusBlock(first + own, { caret: caret + width });
}
