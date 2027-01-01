import { escapeHtml as esc } from '../core/output';
import { MAX_WIDTH, MIN_WIDTH } from '../core/session';
import { LANES, DOC_WIDTH, NO_LIMIT, countLabel, endOn, endsWithSign, hasNotes, isBlank, isSign, laneText, layout, noteWidth, printed, room, signOn, type Cell, type Row } from '../core/tab';
import { LAST_ROW, FIRST_ROW, cutCells, enterKey, insertColumn, keepOpenEnd, moveOn, pressFret, readAt, selectBar, selectedRange, tidyChord, toggleEffect } from '../core/tab-edit';
import { stringNames } from '../core/tunings';
import { line, type Place, type Tab } from '../core/song';
import { isEmpty, leaveTab, nextKind } from './commands';
import { $, charWidth, hasCommand, icon, latinKey, sheet, toast } from './dom';
import { fretboardHtml } from './fretboard';
import { selectLines, startTabDrag } from './selection';
import { END, activate, elementOf, fittingWidth, focusBlock, render } from './sheet';
import { blocks, changed, remember, state } from './state';

const LANE_NAMES = { text: 'Text', chord: 'Chords', effect: 'Effects' };
const tabAt = (index: number) => blocks()[index] as Tab;

// ---------- drawing ----------

/*
 * The tab the cursor is in is open: it shows its three rows above the strings and the fretboard.
 * Opening and closing moves everything below it, so while the mouse button is down nothing opens or
 * closes. Otherwise a drag would end on another string than the one under the mouse.
 */
const activeIndex = () => (state.selection || blocks()[state.active]?.type !== 'tab' ? null : state.active);
let whilePressed: { open: number | null } | null = null;
const isOpen = (index: number) => index === (whilePressed ? whilePressed.open : activeIndex());

document.addEventListener('mousedown', () => void (whilePressed = { open: activeIndex() }), true);
document.addEventListener('mouseup', settle);
document.addEventListener('mousemove', (event) => event.buttons || settle());

/** Opens and closes tabs after a click, and keeps what was clicked where it was on the screen. */
function settle(): void {
  if (!whilePressed) return;
  const changing = [whilePressed.open, activeIndex()];
  whilePressed = null;
  if (changing[0] === changing[1]) return;
  const top = () => (elementOf(state.active)!.querySelector('.cell.cursor') ?? elementOf(state.active)!).getBoundingClientRect().top;
  const before = top();
  for (const index of changing) if (index !== null && blocks()[index]?.type === 'tab') paintTab(index);
  scrollBy(0, top() - before);
}

export function paintTab(index: number): void {
  const tab = tabAt(index);
  const element = elementOf(index)!;
  const open = isOpen(index);
  const active = index === activeIndex();
  keepOpenEnd(tab);
  tab.cursor.column = Math.min(tab.cursor.column, tab.columns.length - 1);
  const cells = open ? tab.columns : printed(tab);
  const rows = layout(cells, room(tab), state.song.tuning);
  const width = tab.width || Math.max(fittingWidth(), ...rows.map((row) => row.length + 13));
  const html = rows.map((row, r) => rowHtml(tab, cells, row, { open, active, width, last: r === rows.length - 1 })).join('');
  const tooWide = Math.max(...rows.map((row) => row.length + 1)) > DOC_WIDTH;
  element.className = `tab${open ? ' open' : ''}`;
  element.style.minWidth = open ? `${width * charWidth + (tab.repeat > 1 ? 62 : 28)}px` : '';
  sheet.style.setProperty('--visible', `${sheet.clientWidth - 96}px`);
  element.innerHTML = `<div class="rows">${html}</div>${open ? underTab(tab, tooWide) : ''}`;
}

interface RowLook {
  open: boolean;
  /** Has the cursor. */
  active: boolean;
  width: number;
  last: boolean;
}

function rowHtml(tab: Tab, cells: Cell[], row: Row, { open, active, width, last }: RowLook): string {
  const names = stringNames(state.song.tuning);
  const range = active ? selectedRange(tab) : null;
  const { cursor } = tab;
  const selected = (column: number, r: number) => !!range && column >= range.left && column <= range.right && r >= range.top && r <= range.bottom;
  const look = (column: number, r: number) =>
    selected(column, r) ? ' selected' : !active || range || cursor.column !== column ? '' : cursor.row === r ? ' cursor' : ' beside';
  const at = (column: number, r: number) => `data-column="${column}" data-row="${r}"`;
  const end = row.items.at(-1)?.index ?? 0;

  const lanes = LANES.map((lane, i) => {
    const r = i + FIRST_ROW;
    const text = laneText(row, cells, lane);
    if (!open && !text.trim()) return '';
    const start = names[0].length + 2;
    const parts = row.items.map((item) => `<span class="cell${look(item.index, r)}" ${at(item.index, r)}>${esc(text.slice(item.x, item.x + item.width).padEnd(item.width))}</span>`);
    return `<span class="lane ${lane}" data-row="${r}" data-end="${end}">${open ? `<span class="lane-name">${LANE_NAMES[lane]}</span>` : ''}${' '.repeat(start)}${parts.join('')}${esc(text.slice(row.length))}</span>`;
  });

  const signInPlace = open && endsWithSign(tab); // while editing, the sign stays where it was typed
  const strings = names.map((name, r) => {
    const parts = row.items.map(({ index, width: room }) => {
      const cell = cells[index];
      const note = isSign(cell) ? signOn(cell, r) : cell.notes[r];
      const own = noteWidth(cell);
      return `<span class="cell ${note ? 'note' : 'dash'}${look(index, r)}" ${at(index, r)}>${note.padEnd(own, '-')}</span><span class="dash${selected(index, r) ? ' selected' : ''}" ${at(index, r)}>${'-'.repeat(room - own)}</span>`;
    });
    const ending = last && !signInPlace ? endOn(tab, r) : '|';
    const fill = last && !open && endsWithSign(tab) ? 0 : Math.max(0, width - ending.length - row.length);
    const first = row.items.length ? ` ${at(row.items[0].index, r)}` : '';
    return `<span class="string" data-row="${r}" data-end="${end}"><span class="string-name">${name}|</span><span class="dash"${first}>-</span>${parts.join('')}<span class="fill">${'-'.repeat(fill)}</span>${ending}${last && r === 0 && countLabel(tab) ? `<span class="count">${countLabel(tab)}</span>` : ''}</span>`;
  });
  const handle = open ? `<div class="width-handle" title="Drag to change the width" style="left:${width * charWidth}px"></div>` : '';
  return `<div class="row">${lanes.join('')}${strings.join('')}${handle}</div>`;
}

function underTab(tab: Tab, tooWide: boolean): string {
  const note = tooWide ? '<div class="under">Wider than an upright Google Docs page</div>' : '';
  if (!state.fretboard) return note;
  const cell = tab.columns[tab.cursor.column];
  const stack = `<div class="under"><button tabindex="-1" class="button" data-stack aria-pressed="${state.stacking}">Stack notes</button>or Shift click, to put notes in one column</div>`;
  return note + stack + fretboardHtml(stringNames(state.song.tuning), (string) => readAt(cell, string));
}

const HEADER_GAP = 14;
const BOTTOM_GAP = 40;

/** Keeps the cursor in sight in a tab that is wider than the sheet or higher than the window. */
export function revealCursor(index: number): void {
  const { column, row } = tabAt(index).cursor;
  const cell = elementOf(index)!.querySelector(`.cell[data-column="${column}"][data-row="${row}"]`);
  if (!cell) return;
  const at = cell.getBoundingClientRect();
  const top = $('header').getBoundingClientRect().bottom + HEADER_GAP;
  if (at.top < top) scrollBy(0, at.top - top);
  else if (at.bottom > innerHeight - BOTTOM_GAP) scrollBy(0, at.bottom - innerHeight + BOTTOM_GAP);
  const view = sheet.getBoundingClientRect();
  if (at.right > view.right - 60) sheet.scrollLeft += at.right - view.right + Math.min(220, view.width / 3);
  else if (at.left < view.left + 70) sheet.scrollLeft -= view.left + 70 - at.left + Math.min(160, view.width / 4);
}

function redraw(index: number): void {
  paintTab(index);
  changed();
  revealCursor(index);
}

// ---------- width ----------

function setWidth(index: number, width: number): void {
  const tab = tabAt(index);
  tab.width = width === NO_LIMIT ? NO_LIMIT : Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, width));
  state.tabWidth = tab.width;
  paintTab(index);
  changed();
}

let widthDrag: { index: number; x: number; timer: number } | null = null;

function followWidthDrag(): void {
  if (!widthDrag) return;
  const { index, x } = widthDrag;
  const view = sheet.getBoundingClientRect();
  if (x > view.right - 14) sheet.scrollLeft += 14;
  else if (x < view.left + 70) sheet.scrollLeft -= 14;
  const width = Math.round((x - elementOf(index)!.querySelector('.row')!.getBoundingClientRect().left) / charWidth);
  if (width !== tabAt(index).width) setWidth(index, width);
}
document.addEventListener('mousemove', (event) => {
  if (!widthDrag) return;
  widthDrag.x = event.clientX;
  followWidthDrag();
});
document.addEventListener('mouseup', () => {
  if (!widthDrag) return;
  clearInterval(widthDrag.timer);
  widthDrag = null;
  document.body.classList.remove('changing-width');
});

// ---------- mouse ----------

/** The place in a tab under an element, also for the empty space behind a row. */
export function placeAt(target: Element | null): Place | null {
  const cell = target?.closest<HTMLElement>('[data-column]');
  if (cell) return { column: Number(cell.dataset.column), row: Number(cell.dataset.row) };
  const row = target?.closest<HTMLElement>('[data-end]');
  return row ? { column: Number(row.dataset.end), row: Number(row.dataset.row) } : null;
}

function onMouseDown(event: MouseEvent, index: number): void {
  const target = event.target as Element;
  const tab = tabAt(index);
  if (target.closest('.width-handle')) {
    event.preventDefault();
    remember();
    // keeps scrolling while the mouse rests at the edge of the sheet
    widthDrag = { index, x: event.clientX, timer: window.setInterval(followWidthDrag, 40) };
    document.body.classList.add('changing-width');
    return;
  }
  const place = placeAt(target);
  if (!place) {
    if (target.closest('button, .fretboard')) event.preventDefault();
    return;
  }
  event.preventDefault();
  if (state.selection) selectLines(null);
  tab.anchor = event.shiftKey ? (tab.anchor ?? { column: tab.cursor.column, row: tab.cursor.row }) : null;
  tab.cursor = { ...place, fresh: true };
  const isSecondClick = event.detail === 2;
  if (isSecondClick) selectBar(tab);
  focusBlock(index, { scroll: false });
  if (!isSecondClick) startTabDrag(index, place);
}

/** Buttons that work on the tab the cursor is in: techniques, effects, width and fretboard. */
export function useTabButton(event: MouseEvent): void {
  const index = state.active;
  const button = (event.target as Element).closest<HTMLElement>('button');
  if (!button || blocks()[index]?.type !== 'tab' || state.selection) return;
  const tab = tabAt(index);
  const { key, effect, width, fret, string, stack, neck } = button.dataset;
  if (width !== undefined) {
    remember();
    const now = tab.width || fittingWidth();
    setWidth(index, Number(width) ? now + Number(width) : tab.width === NO_LIMIT ? now : NO_LIMIT);
  } else if (stack !== undefined) state.stacking = !state.stacking;
  else if (neck !== undefined) state.fretboard = !state.fretboard;
  else if (effect !== undefined) {
    remember();
    toggleEffect(tab, effect);
  } else if (key !== undefined || fret !== undefined) {
    remember();
    if (key !== undefined) enter(tab, key);
    else pressFret(tab, Number(string), Number(fret), event.shiftKey || state.stacking);
    tab.anchor = null;
  } else return;
  redraw(index);
  elementOf(index)!.focus({ preventScroll: true });
}

function enter(tab: Tab, key: string): void {
  const problem = enterKey(tab, key);
  if (problem) toast(problem);
}

export function mountTab(element: HTMLElement, index: number): void {
  element.tabIndex = 0;
  element.addEventListener('focus', () => {
    if (state.selection) selectLines(null);
    if (state.active === index) return;
    activate(index);
    paintTab(index);
  });
  element.addEventListener('keydown', (event) => onKey(event, index));
  element.addEventListener('mousedown', (event) => onMouseDown(event, index));
  element.addEventListener('click', useTabButton);
  paintTab(index);
}

// ---------- keyboard ----------

/** Letters that go to a row above the note. */
const ROW_KEYS: Record<string, number> = { t: -3, c: -2, e: -1 };
/** The string to come back to from a row above. */
let stringBefore = 2;

function onKey(event: KeyboardEvent, index: number): void {
  if (hasCommand(event) || event.altKey || event.isComposing) return;
  if (!useKey(event, index)) return;
  event.preventDefault();
  if (blocks()[index]?.type === 'tab' && state.active === index && !state.selection) redraw(index);
}

/** Returns whether the key means something in a tab. */
function useKey(event: KeyboardEvent, index: number): boolean {
  const tab = tabAt(index);
  const { cursor } = tab;
  const { shiftKey } = event;
  const key = cursor.row === FIRST_ROW ? event.key : latinKey(event); // free text may use any alphabet
  const here = tab.columns[cursor.column];
  const empty = isEmpty(tab);

  if (/^(Arrow|Home$|End$)/.test(key)) return moveCursor(tab, key, shiftKey, index);
  switch (key) {
    case 'Tab':
      if (empty) nextKind(index, shiftKey);
      else leaveGap(tab, shiftKey);
      return true;
    case 'Enter':
      tidyChord(tab);
      tab.anchor = null;
      if (cursor.row >= 0 || empty) leaveTab(index);
      else {
        if (hasNotes(here)) moveOn(tab); // the next note, unless this chord still waits for its own
        Object.assign(cursor, { row: stringBefore, fresh: true });
      }
      return true;
    case 'Escape':
      tab.anchor = null;
      return true;
    case ' ':
      remember();
      if (cursor.row === FIRST_ROW && readAt(here, FIRST_ROW)) enter(tab, ' ');
      else moveOn(tab);
      tab.anchor = null;
      return true;
    case 'Backspace':
    case 'Delete':
      remember();
      if (tab.anchor) cutCells(tab);
      else if (key === 'Delete') deleteHere(tab);
      else if (empty) replaceWithLine(index);
      else eraseBack(tab);
      return true;
  }
  if (key.length !== 1) return false;
  if (key === '~') {
    remember();
    toggleEffect(tab, '~');
    return true;
  }
  tab.anchor = null;
  if (cursor.row < 0) {
    remember();
    enter(tab, key);
  } else if (key in ROW_KEYS) goAbove(tab, ROW_KEYS[key]);
  else if (key === 'i') {
    remember();
    insertColumn(tab);
  } else if (key === '-') {
    remember();
    moveOn(tab);
  } else if (/[\dhpbr/\\x|:]/.test(key)) {
    remember();
    enter(tab, key);
  } else return false;
  return true;
}

function moveCursor(tab: Tab, key: string, selecting: boolean, index: number): boolean {
  const { cursor } = tab;
  const leaves = !selecting && ((key === 'ArrowUp' && cursor.row === FIRST_ROW) || (key === 'ArrowDown' && cursor.row === LAST_ROW));
  tab.anchor = selecting ? (tab.anchor ?? { column: cursor.column, row: cursor.row }) : null;
  tidyChord(tab);
  if (leaves) {
    if (key === 'ArrowDown') blocks()[index + 1] ? focusBlock(index + 1, { row: FIRST_ROW + 3 }) : leaveTab(index);
    else if (index > 0) focusBlock(index - 1, { caret: END, row: LAST_ROW });
    return true;
  }
  const last = tab.columns.length - 1;
  if (key === 'ArrowUp') cursor.row = Math.max(FIRST_ROW, cursor.row - 1);
  else if (key === 'ArrowDown') cursor.row = Math.min(LAST_ROW, cursor.row + 1);
  else if (key === 'ArrowLeft') cursor.column = Math.max(0, cursor.column - 1);
  else if (key === 'Home') cursor.column = 0;
  else if (key === 'End') cursor.column = last;
  else if (selecting) cursor.column = Math.min(last, cursor.column + 1);
  else if (cursor.column < last || !isBlank(tab.columns[last])) moveOn(tab);
  cursor.fresh = true;
  return true;
}

/** The Tab key: one empty column between two notes. */
function leaveGap(tab: Tab, back: boolean): void {
  const { cursor } = tab;
  if (back) {
    cursor.column = Math.max(0, cursor.column - 1);
    cursor.fresh = true;
  } else {
    remember();
    const wasNote = cursor.row >= 0 && hasNotes(tab.columns[cursor.column]);
    moveOn(tab);
    if (wasNote) moveOn(tab);
  }
  tab.anchor = null;
}

function goAbove(tab: Tab, row: number): void {
  const { cursor } = tab;
  stringBefore = cursor.row;
  const before = tab.columns[cursor.column - 1];
  if (isBlank(tab.columns[cursor.column]) && before && hasNotes(before)) cursor.column--; // the note just played
  Object.assign(cursor, { row, fresh: true });
}

function eraseBack(tab: Tab): void {
  const { cursor } = tab;
  const cell = tab.columns[cursor.column];
  const value = readAt(cell, cursor.row);
  if (value && !isSign(cell)) {
    if (cursor.row < 0) cell[LANES[cursor.row - FIRST_ROW]] = value.slice(0, -1);
    else cell.notes[cursor.row] = value.slice(0, -1);
  } else {
    if ((isSign(cell) || isBlank(cell)) && tab.columns.length > 1) tab.columns.splice(cursor.column, 1);
    cursor.column = Math.max(0, cursor.column - 1);
  }
  cursor.fresh = false;
}

function deleteHere(tab: Tab): void {
  const { cursor } = tab;
  const cell = tab.columns[cursor.column];
  if (isSign(cell) || isBlank(cell)) tab.columns.splice(cursor.column, 1);
  else if (cursor.row < 0) cell[LANES[cursor.row - FIRST_ROW]] = '';
  else cell.notes[cursor.row] = '';
  cursor.fresh = true;
}

function replaceWithLine(index: number): void {
  blocks()[index] = line();
  render();
  focusBlock(index);
}

export const TECHNIQUES = [['h', 'Hammer-on'], ['p', 'Pull-off'], ['/', 'Slide up'], ['\\', 'Slide down'], ['b', 'Bend'], ['r', 'Release'], ['x', 'Muted'], ['|', 'Bar line'], [':', 'Repeat sign']] as const;
export const EFFECTS = [['~', 'Vibrato'], ['P.M.', 'Palm mute'], ['A.H.', 'Artificial harmonic'], ['N.H.', 'Natural harmonic'], ['P.S.', 'Pitch shift'], ['T', 'Tap'], ['let ring', 'Let ring']] as const;

/** The header row for the tab the cursor is in. */
export function tabTools(tab: Tab): string {
  const cell = tab.columns[tab.cursor.column];
  const effect = isSign(cell) ? '' : cell.effect;
  const noLimit = tab.width === NO_LIMIT;
  const button = (content: string, name: string, data: string, pressed?: boolean) =>
    `<button class="key" tabindex="-1" ${data} aria-label="${name}" data-tip="${name}"${pressed === undefined ? '' : ` aria-pressed="${pressed}"`}>${content}</button>`;
  const techniques = TECHNIQUES.map(([key, name]) => button(key === ':' ? ':||' : key, name, `data-key="${esc(key)}" data-tip-key="${esc(key)}"`));
  const effects = EFFECTS.map(([value, name]) => button(value, name, `data-effect="${value}"`, effect === value));
  const wide = (name: string, symbol: string, data: string, pressed: boolean) =>
    `<button class="button square" tabindex="-1" ${data} aria-pressed="${pressed}" aria-label="${name}" data-tip="${name}">${icon(symbol)}<span class="when-wide">${name}</span></button>`;
  const ending = tab.anchor
    ? copyButtons()
    : `<div class="stepper" role="group" aria-label="Grid width"><span>Width</span><button class="button" tabindex="-1" data-width="-4" aria-label="Narrower">${icon('minus')}</button><strong>${noLimit ? 'Any' : tab.width}</strong><button class="button" tabindex="-1" data-width="4" aria-label="Wider">${icon('plus')}</button></div>` +
      wide('One long line', 'long', 'data-width="0"', noLimit) + wide('Fretboard', 'neck', 'data-neck', state.fretboard);
  return `<span class="group-name">On the note</span>${techniques.join('')}<span class="divider"></span><span class="group-name">Above the note</span>${effects.join('')}<span class="spacer"></span><span class="divider"></span>${ending}`;
}

export const copyButtons = () => `<button class="button" data-do="copy">${icon('copy')}Copy</button><button class="button" data-do="cut">${icon('cut')}Cut</button>`;
