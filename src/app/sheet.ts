import { kindOf, line } from '../core/song';
import { DOC_WIDTH } from '../core/tab';
import { tidyChord } from '../core/tab-edit';
import { charWidth, sheet } from './dom';
import { mountLine, paintLine } from './line-view';
import { paintSelection } from './selection';
import { blocks, changed, state, stepBack, stepForward } from './state';
import { mountTab, paintTab, revealCursor } from './tab-view';

export const elementOf = (index: number) => sheet.querySelector<HTMLElement>(`:scope > [data-index="${index}"]`);

let drawing = false;
/** While the sheet is drawn again, a line losing the focus has not been left by the owner. */
export const isDrawing = () => drawing;

/** Draws the whole sheet again. */
export function render(): void {
  state.active = Math.min(state.active, blocks().length - 1);
  drawing = true;
  sheet.textContent = '';
  drawing = false;
  blocks().forEach((block, index) => {
    const element = document.createElement(block.type === 'tab' ? 'div' : 'textarea');
    element.dataset.index = String(index);
    sheet.append(element);
    if (element instanceof HTMLTextAreaElement) mountLine(element, index);
    else mountTab(element, index);
  });
  paintSelection();
  changed();
}

/** Fits every block to the sheet after its width has changed. */
export function refit(): void {
  blocks().forEach((_, index) => repaint(index));
  paintSelection();
}

export function repaint(index: number): void {
  const element = elementOf(index);
  if (element instanceof HTMLTextAreaElement) paintLine(element, index);
  else if (element) paintTab(index);
}

/** Makes a block the one the cursor is in. */
export function activate(index: number): void {
  const before = state.active;
  if (before === index) return;
  state.active = index;
  const left = blocks()[before];
  if (left?.type === 'tab') {
    tidyChord(left);
    left.anchor = null;
    repaint(before);
  }
  changed();
}

export interface Focus {
  /** Character on a line; the end of the line when it is beyond it. */
  caret?: number;
  /** Row of a tab. */
  row?: number;
  scroll?: boolean;
}

export const END = Number.MAX_SAFE_INTEGER;

export function focusBlock(index: number, { caret = 0, row, scroll = true }: Focus = {}): void {
  const block = blocks()[index];
  const element = elementOf(index);
  if (!block || !element) return;
  if (block.type === 'tab') {
    if (row !== undefined) Object.assign(block.cursor, { row, fresh: true });
    activate(index);
    paintTab(index);
    changed();
  }
  element.focus({ preventScroll: true });
  if (element instanceof HTMLTextAreaElement) {
    const at = Math.min(caret, element.value.length);
    element.setSelectionRange(at, at);
    activate(index);
    changed();
  }
  if (!scroll) return;
  element.scrollIntoView({ block: 'nearest' });
  if (block.type === 'tab') revealCursor(index);
}

/** Goes to a column of a line. An empty or chord line is filled with spaces up to it. */
export function focusColumn(index: number, column: number, fill = false): void {
  const block = blocks()[index];
  if (!block) return;
  focusBlock(index, { caret: column });
  if (block.type === 'tab' || !fill || index === 0 || block.text.length >= column) return;
  if (kindOf(state.song, index) !== 'chords' && block.text.trim()) return;
  const element = elementOf(index) as HTMLTextAreaElement;
  block.text = block.text.padEnd(column);
  element.value = block.text;
  element.setSelectionRange(column, column);
}

/** Widest tab that fits the sheet and an upright Google Docs page. */
const SHEET_MARGINS = 142;
export const fittingWidth = () => Math.max(40, Math.min(DOC_WIDTH, Math.floor((sheet.clientWidth - SHEET_MARGINS) / charWidth)));
export const widthForNewTab = () => state.tabWidth ?? fittingWidth();

/** Undoes or redoes a change and puts the cursor where the change was. */
function take(step: () => boolean): void {
  const before = blocks();
  if (!step()) return;
  render();
  const [old, now] = [before[state.active], blocks()[state.active]];
  const areLines = old && old.type !== 'tab' && now.type !== 'tab';
  focusBlock(state.active, { caret: areLines ? endOfChange(old.text, now.text) : END });
}
export const undo = () => take(stepBack);
export const redo = () => take(stepForward);

function endOfChange(before: string, now: string): number {
  let same = 0;
  while (same < Math.min(before.length, now.length) && before.at(-1 - same) === now.at(-1 - same)) same++;
  return now.length - same;
}

/** Goes on writing at the end of the song. */
export function insertAfterLast(): void {
  const last = blocks().length - 1;
  const block = blocks()[last];
  if (block.type !== 'tab' && !block.text.trim()) return focusBlock(last);
  blocks().push(line());
  render();
  focusBlock(last + 1);
}
