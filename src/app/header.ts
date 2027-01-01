import { escapeHtml as esc } from '../core/output';
import { isChordLine, notChords } from '../core/chords';
import { PARTS } from '../core/parts';
import { kindOf, repeatOf, type Tab } from '../core/song';
import { NO_LIMIT, isSign } from '../core/tab';
import type { Tuning } from '../core/tunings';
import { hasUnsavedChanges, session } from './autosave';
import { copySelection, copySong, cutSelection } from './clipboard';
import { addPart, changeKind, changeRepeat, isEmpty, type LineKind } from './commands';
import { $, forThisKeyboard, icon, sheet } from './dom';
import { loadSession, openExample, saveSession, startNewSong } from './files';
import { paintHelp, toggleHelp } from './help';
import { onMenuChoice, setUpMenus } from './menus';
import { VERSION } from './newer-page';
import { deleteSelected, selectedIndexes } from './selection';
import { END, elementOf, focusBlock, redo, render, undo } from './sheet';
import { activeTab, blocks, canRedo, canUndo, changed, onChange, remember, state } from './state';
import { useTabButton } from './tab-view';
import { setUpTips } from './tips';
import { update } from './update';

const header = $('header');
const lineRow = $('#line-row');
const toolRow = $('#tool-row');
const [lessRepeat, moreRepeat] = lineRow.querySelectorAll<HTMLButtonElement>('[data-repeat]');

const press = (element: Element, on: boolean) => element.setAttribute('aria-pressed', String(on));
const key = (name: string) => `<kbd>${forThisKeyboard(name)}</kbd>`;

/** Replaces content only when it differs, so that a button is not swapped while it is being clicked. */
const shownIn = new WeakMap<Element, string>();
function show(element: Element, html: string): void {
  if (shownIn.get(element) === html) return;
  element.innerHTML = html;
  shownIn.set(element, html);
}

const PROBLEMS = {
  refused: { status: 'Auto-save is not working. Save to a file', reason: 'This browser does not let the page keep your song' },
  outdated: { status: 'Reload this page to go on', reason: 'A newer version of the editor is open in another tab' },
};

function paintFileRow(): void {
  const unsaved = hasUnsavedChanges();
  const name = session.file ? `<b>${esc(session.file.name.replace(/\.gnotes$/, ''))}</b>` : '';
  const status = session.problem ? `<span class="problem">${PROBLEMS[session.problem].status}</span>` : `<span>${session.file && !unsaved ? 'Saved to file' : 'Auto-saved'}</span>`;
  const element = $('#file');
  show(element, name + status);
  element.dataset.tip = session.problem ? PROBLEMS[session.problem].reason : 'Every change is kept in this browser, also if you close the tab';
  $('#save-now').hidden = !!session.file && !unsaved;
  $<HTMLButtonElement>('#undo').disabled = !canUndo();
  $<HTMLButtonElement>('#redo').disabled = !canRedo();
}

function paintLineRow(): void {
  const kind = kindOf(state.song, state.active);
  const selecting = !!state.selection;
  for (const button of lineRow.querySelectorAll<HTMLButtonElement>('.kinds button')) {
    button.disabled = selecting;
    press(button, !selecting && (button.dataset.kind ?? 'section') === kind);
  }
  const repeats = !selecting && kind !== 'title' && kind !== 'text';
  $('#repeat').hidden = !repeats;
  if (repeats) {
    const count = repeatOf(state.song, state.active);
    $('#repeat-count').textContent = `*${count}`;
    lessRepeat.disabled = count < 2;
    moreRepeat.disabled = kind === 'chords' && isEmpty(blocks()[state.active]);
  }
  $<HTMLSelectElement>('#tuning').value = state.song.tuning;
}

function toolsForNow(): string {
  if (state.selection) {
    const kinds = new Set(selectedIndexes().map((i) => kindOf(state.song, i)));
    const mixed = kinds.size > 1 && (kinds.has('chords') || kinds.has('tab'));
    const count = selectedIndexes().length;
    return `<strong>${count} ${count === 1 ? 'line' : 'lines'} selected</strong><span class="divider"></span>${copyButtons()}` +
      (mixed ? `<button class="button" data-do="copy-chords">${icon('chords')}Copy only the chords</button>` : '') +
      `<button class="button" data-do="delete">${icon('delete')}Delete</button>`;
  }
  const tab = activeTab();
  return tab ? tabTools(tab) : `<span class="hint">${hintForLine()}</span>`;
}

const TECHNIQUES = [['h', 'Hammer-on'], ['p', 'Pull-off'], ['/', 'Slide up'], ['\\', 'Slide down'], ['b', 'Bend'], ['r', 'Release'], ['x', 'Muted'], ['|', 'Bar line']] as const;
const EFFECTS = [['~', 'Vibrato'], ['P.M.', 'Palm mute'], ['A.H.', 'Artificial harmonic'], ['N.H.', 'Natural harmonic'], ['P.S.', 'Pitch shift'], ['T', 'Tap'], ['let ring', 'Let ring']] as const;

/** The header row for the tab the cursor is in. */
function tabTools(tab: Tab): string {
  const cell = tab.columns[tab.cursor.column];
  const effect = isSign(cell) ? '' : cell.effect;
  const noLimit = tab.width === NO_LIMIT;
  const button = (content: string, name: string, data: string, pressed?: boolean) =>
    `<button class="key" tabindex="-1" ${data} aria-label="${name}" data-tip="${name}"${pressed === undefined ? '' : ` aria-pressed="${pressed}"`}>${content}</button>`;
  const techniques = TECHNIQUES.map(([key, name]) => button(key, name, `data-key="${esc(key)}" data-tip-key="${esc(key)}"`));
  const effects = EFFECTS.map(([value, name]) => button(value, name, `data-effect="${value}"`, effect === value));
  const wide = (name: string, symbol: string, data: string, pressed: boolean) =>
    `<button class="button square" tabindex="-1" ${data} aria-pressed="${pressed}" aria-label="${name}" data-tip="${name}">${icon(symbol)}<span class="when-wide">${name}</span></button>`;
  const ending = tab.anchor
    ? copyButtons()
    : `<div class="stepper" role="group" aria-label="Grid width"><span>Width</span><button class="button" tabindex="-1" data-width="-4" aria-label="Narrower">${icon('minus')}</button><strong>${noLimit ? 'Any' : tab.width}</strong><button class="button" tabindex="-1" data-width="4" aria-label="Wider">${icon('plus')}</button></div>` +
      wide('One long line', 'long', 'data-width="0"', noLimit) + wide('Fretboard', 'neck', 'data-neck', state.fretboard);
  return `<span class="group-name">On the note</span>${techniques.join('')}<span class="divider"></span><span class="group-name">Above the note</span>${effects.join('')}<span class="spacer"></span><span class="divider"></span>${ending}`;
}

const copyButtons = () => `<button class="button" data-do="copy">${icon('copy')}Copy</button><button class="button" data-do="cut">${icon('cut')}Cut</button>`;

function hintForLine(): string {
  const block = blocks()[state.active];
  if (block.type === 'tab') return '';
  const kind = kindOf(state.song, state.active);
  if (kind === 'title') return `Song title. Press ${key('Enter')} to start the song`;
  if (!block.text.trim() && kind === 'chords') return `Type the chords. ${key('Tab')} turns this line into a tab`;
  if (!block.text.trim()) return `Press ${key('Tab')} to change the line type`;
  if (kind === 'section') return 'Add a number, or *2 to repeat the part';
  if (kind === 'text') return `${key('Tab')} adds space, ${key('Alt ↑')} puts a chord above this word`;
  const wrong = wrongChords(block.text);
  return wrong.length ? `<span class="problem">Not a chord name: ${esc(wrong.join(', '))}</span>` : `${key('Tab')} jumps ahead to the next chord`;
}

/** Words that are not chords, leaving out the one that is still being typed. */
function wrongChords(text: string): string[] {
  const element = elementOf(state.active) as HTMLTextAreaElement | null;
  const typing = element === document.activeElement && element?.selectionStart === text.length;
  return isChordLine(text) ? [] : notChords(typing ? text.replace(/\S+$/, '') : text);
}

function paint(): void {
  paintFileRow();
  paintLineRow();
  show(toolRow, toolsForNow());
  paintHelp(state.selection ? 'selection' : kindOf(state.song, state.active));
}

const DO: Record<string, () => void> = {
  copy: () => void copySelection(),
  'copy-chords': () => void copySelection(true),
  cut: cutSelection,
  delete: deleteSelected,
};

export function setUpHeader(): void {
  // a click up here leaves the cursor in the song
  header.addEventListener('mousedown', (event) => {
    if (!(event.target as Element).closest('select')) event.preventDefault();
  });
  lineRow.addEventListener('click', (event) => {
    const { kind, repeat } = (event.target as Element).closest('button')?.dataset ?? {};
    if (kind) changeKind(state.active, kind as LineKind);
    if (repeat) changeRepeat(repeatOf(state.song, state.active) + Number(repeat));
  });
  toolRow.addEventListener('click', (event) => {
    const action = (event.target as Element).closest('button')?.dataset.do;
    if (action) DO[action]();
    else useTabButton(event);
  });
  $('#tuning').addEventListener('change', (event) => {
    remember();
    state.song.tuning = (event.target as HTMLSelectElement).value as Tuning;
    render();
    focusBlock(state.active, { caret: END });
  });
  $('#undo').addEventListener('click', undo);
  $('#redo').addEventListener('click', redo);
  $('#copy-song').addEventListener('click', copySong);
  $('#save-now').addEventListener('click', () => void saveSession());
  $('#help-button').addEventListener('click', toggleHelp);

  $('#part-menu').innerHTML = `${PARTS.map((part) => `<button role="menuitem" data-part="${part}">${part}</button>`).join('')}<hr><button role="menuitem" data-part="">Another name</button>`;
  $('#version').textContent = VERSION;
  setUpMenus();
  onMenuChoice('#part-menu', ({ part }) => (part ? addPart(part) : changeKind(state.active, 'section')));
  const files: Record<string, () => Promise<unknown>> = { new: startNewSong, load: loadSession, save: () => saveSession(), 'save-as': () => saveSession(true), example: openExample, update };
  onMenuChoice('#file-menu', ({ file }) => void files[file!]());
  setUpTips(header);
  setUpTips(sheet);
  onChange(paint);
  changed();
}
