import type { Clip } from '../core/clip';
import { kindOf, line, type Block, type Line, type Place } from '../core/song';
import { isSign } from '../core/tab';
import { copyCells, cutCells } from '../core/tab-edit';
import { charWidth, hasCommand, sheet } from './dom';
import { END, elementOf, focusBlock, insertAfterLast, render, repaint } from './sheet';
import { activeTab, blocks, changed, remember, state } from './state';
import { placeAt } from './tab-view';

const LINE_PADDING = 6; // pixels left of the first character

/** Chords and words use the fixed-width font, so a box can be drawn across them. */
const inColumns = (index: number) => ['text', 'chords'].includes(kindOf(state.song, index));

/** Selects whole lines, or nothing. */
export function selectLines(from: number, to: number): void;
export function selectLines(nothing: null): void;
export function selectLines(from: number | null, to = 0): void {
  state.selection = from === null ? null : { mode: 'lines', from, to, left: 0, right: 0 };
  if (state.selection) leaveBlock();
  paintSelection();
  changed();
}

export const selectAll = () => selectLines(0, blocks().length - 1);

/** With lines selected, the keyboard belongs to the sheet and not to the block the cursor was in. */
function leaveBlock(): void {
  const tab = activeTab();
  if (tab) {
    tab.anchor = null;
    repaint(state.active);
  }
  getSelection()?.removeAllRanges();
  sheet.focus({ preventScroll: true });
}

export function selectedIndexes(): number[] {
  const { from, to } = state.selection!;
  const first = Math.min(from, to);
  return Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => first + i);
}

export function paintSelection(): void {
  sheet.querySelectorAll('.box').forEach((box) => box.remove());
  sheet.querySelectorAll('.in-selection').forEach((element) => element.classList.remove('in-selection'));
  if (!state.selection) return;
  const { mode, left, right } = state.selection;
  for (const index of selectedIndexes()) {
    const element = elementOf(index)!;
    if (mode === 'lines' || !inColumns(index)) {
      element.classList.add('in-selection');
      continue;
    }
    const box = document.createElement('div');
    box.className = 'box';
    Object.assign(box.style, {
      left: `${element.offsetLeft + LINE_PADDING + left * charWidth}px`, top: `${element.offsetTop}px`,
      width: `${Math.max(2, (right - left) * charWidth)}px`, height: `${element.offsetHeight}px`,
    });
    sheet.append(box);
  }
}

// ---------- copying ----------

/** What a copy command would take, or null when nothing is selected. */
export function selectedClip(): Clip | null {
  if (!state.selection) {
    const tab = activeTab();
    return tab && document.activeElement === elementOf(state.active) ? { kind: 'cells', ...copyCells(tab) } : null;
  }
  const { mode, left, right } = state.selection;
  const indexes = selectedIndexes();
  if (mode === 'box') {
    const rows = indexes.filter(inColumns).map((i) => ({ type: kindOf(state.song, i) as 'text' | 'chords', text: textAt(i).slice(left, right) }));
    return { kind: 'box', width: right - left, rows };
  }
  const copies = indexes.map((i): Block => {
    const block = structuredClone(blocks()[i]);
    const kind = kindOf(state.song, i);
    return block.type === 'tab' || kind === 'title' || kind === 'tab' ? block : { ...block, type: kind };
  });
  return { kind: 'lines', ...(kindOf(state.song, indexes[0]) === 'title' && { title: true }), blocks: copies };
}

/** Only the chords of the selection: chord lines, and the names above tabs. */
export function selectedChords(): Clip {
  const { mode, left, right } = state.selection!;
  const lines = selectedIndexes().map((i): Line => {
    const block = blocks()[i];
    if (block.type === 'tab') return line(block.columns.flatMap((cell) => (isSign(cell) || !cell.chord ? [] : cell.chord)).join('  '), 'chords');
    if (kindOf(state.song, i) !== 'chords') return line();
    return mode === 'box' ? line(block.text.slice(left, right), 'chords') : { ...block, type: 'chords' };
  });
  return { kind: 'lines', blocks: lines.filter((chords) => chords.text) };
}

const textAt = (index: number) => {
  const block = blocks()[index];
  return block.type === 'tab' ? '' : block.text;
};

export function deleteSelected(): void {
  remember();
  if (!state.selection) {
    const tab = activeTab();
    if (!tab) return;
    cutCells(tab);
    repaint(state.active);
    return changed();
  }
  const { mode, left, right } = state.selection;
  const indexes = selectedIndexes();
  if (mode === 'lines') {
    const title = indexes[0] === 0 ? [line()] : []; // a song always has its title line
    blocks().splice(indexes[0], indexes.length, ...title);
  } else
    for (const i of indexes) {
      const block = blocks()[i];
      if (inColumns(i) && block.type !== 'tab') block.text = block.text.slice(0, left) + block.text.slice(right);
    }
  state.active = Math.min(indexes[0], blocks().length - 1);
  state.selection = null;
  render();
  focusBlock(state.active, { caret: END });
}

// ---------- mouse ----------

type Drag = { index: number } & ({ column: number; place?: undefined } | { place: Place; column?: undefined });
let drag: Drag | null = null;

export const startTabDrag = (index: number, place: Place) => void (drag = { index, place });

const columnAt = (index: number, x: number) => Math.max(0, Math.round((x - elementOf(index)!.getBoundingClientRect().left - LINE_PADDING) / charWidth));

function indexAt(y: number): number {
  let found = 0;
  blocks().forEach((_, i) => {
    if (y >= elementOf(i)!.getBoundingClientRect().top) found = i;
  });
  return found;
}

sheet.addEventListener('mousedown', (event) => {
  if (event.button) return;
  const target = event.target as HTMLElement;
  if (target instanceof HTMLTextAreaElement) {
    const index = Number(target.dataset.index);
    drag = { index, column: columnAt(index, event.clientX) };
    if (state.selection) selectLines(null);
  } else if (target === sheet) {
    event.preventDefault();
    if (state.selection) selectLines(null);
    clickBeside(event.clientY);
  }
});

/** A click next to the lines goes to the nearest one, and a click below them goes on writing. */
function clickBeside(y: number): void {
  const last = blocks().length - 1;
  if (y < elementOf(last)!.getBoundingClientRect().bottom) {
    const index = indexAt(y);
    focusBlock(index);
    drag = { index, column: 0 };
  } else insertAfterLast();
}

document.addEventListener('mousemove', (event) => {
  if (!drag) return;
  if (!(event.buttons & 1)) return void (drag = null);
  const index = indexAt(event.clientY);
  if (drag.place && index === drag.index) return dragInTab(event, drag.index, drag.place);
  if (index === drag.index && !state.selection) return;
  event.preventDefault();
  document.body.classList.add('selecting');
  if (drag.place || !inColumns(drag.index)) {
    if (state.selection?.to !== index) selectLines(drag.index, index);
    return;
  }
  const column = inColumns(index) ? columnAt(index, event.clientX) : END;
  state.selection = { mode: 'box', from: drag.index, to: index, left: Math.min(drag.column!, column), right: Math.max(drag.column!, column) };
  leaveBlock();
  paintSelection();
  changed();
});

function dragInTab(event: MouseEvent, index: number, from: Place): void {
  if (state.selection) selectLines(null);
  const tab = blocks()[index];
  const place = placeAt(document.elementFromPoint(event.clientX, event.clientY));
  if (!place || tab.type !== 'tab' || (tab.cursor.column === place.column && tab.cursor.row === place.row)) return;
  tab.anchor ??= from;
  Object.assign(tab.cursor, place, { fresh: true });
  focusBlock(index, { scroll: false });
}

document.addEventListener('mouseup', () => {
  document.body.classList.remove('selecting');
  if (drag && state.selection?.mode === 'box') finishBox();
  drag = null;
});

/** A box over all of the text becomes whole lines. Other boxes grow until no chord is cut in half. */
function finishBox(): void {
  const selection = state.selection!;
  const indexes = selectedIndexes();
  const lengths = indexes.map((i) => textAt(i).length);
  const needed = blocks()[indexes.at(-1)!].type === 'tab' ? Math.max(...lengths) : lengths.at(-1)!;
  if (selection.left === 0 && selection.right >= needed) selection.mode = 'lines';
  else
    for (const i of indexes)
      if (kindOf(state.song, i) === 'chords')
        for (const chord of textAt(i).matchAll(/\S+/g)) {
          const end = chord.index + chord[0].length;
          if (chord.index < selection.left && end > selection.left) selection.left = chord.index;
          if (chord.index < selection.right && end > selection.right) selection.right = end;
        }
  if (selection.from === selection.to && selection.left === selection.right) state.selection = null;
  paintSelection();
  changed();
}

// ---------- keyboard ----------

sheet.addEventListener('keydown', (event) => {
  if (event.target !== sheet || !state.selection || hasCommand(event)) return;
  const { key, shiftKey } = event;
  const { from, to } = state.selection;
  if (shiftKey && (key === 'ArrowUp' || key === 'ArrowDown')) {
    const end = Math.max(0, Math.min(blocks().length - 1, to + (key === 'ArrowUp' ? -1 : 1)));
    selectLines(from, end);
    elementOf(end)!.scrollIntoView({ block: 'nearest' });
  } else if (key === 'Backspace' || key === 'Delete') deleteSelected();
  else if (key === 'Escape' || key.startsWith('Arrow')) {
    selectLines(null);
    focusBlock(to, { caret: END });
  } else return;
  event.preventDefault();
});
