import { kindOf, line, newTab, setRepeat, tidyLine, withTimes, type Block, type Kind } from '../core/song';
import { written } from '../core/tab';
import { END, elementOf, focusBlock, focusColumn, render, repaint, widthForNewTab } from './sheet';
import { blocks, changed, remember, state } from './state';

/** Changes to the song that several parts of the screen ask for. */

export type LineKind = Exclude<Kind, 'title'>;
/** The order the Tab key goes through. */
const KINDS: LineKind[] = ['text', 'chords', 'tab', 'section'];

const newBlock = (kind: LineKind): Block => (kind === 'tab' ? newTab(widthForNewTab()) : line('', kind));
export const isEmpty = (block: Block) => (block.type === 'tab' ? !written(block).length : !block.text.trim());

export function insertAfter(index: number, ...added: Block[]): void {
  blocks().splice(index + 1, 0, ...added);
  render();
  focusBlock(index + 1);
}

export function changeKind(index: number, kind: LineKind): void {
  const block = blocks()[index];
  if (block.type !== 'tab') delete block.follows; // the owner has decided
  if (kind === kindOf(state.song, index)) return focusBlock(index, { caret: END });
  remember();
  if (index === 0) return insertAfter(0, newBlock(kind));
  if (isEmpty(block)) {
    blocks()[index] = newBlock(kind);
    render();
    return focusBlock(index);
  }
  if (kind === 'tab' || block.type === 'tab') return insertAfter(index, newBlock(kind));
  const caret = (elementOf(index) as HTMLTextAreaElement).selectionStart;
  if (block.repeat) block.text = withTimes(block); // only chord lines keep the count apart
  delete block.repeat;
  block.type = kind;
  block.fixed = kind === 'text';
  const spaces = block.text.match(/ *$/)![0]; // typed for what comes next
  tidyLine(state.song, index);
  block.text = block.text.trimEnd() + spaces;
  render();
  focusBlock(index, { caret });
}

export function nextKind(index: number, back: boolean): void {
  const at = KINDS.indexOf(kindOf(state.song, index) as LineKind);
  changeKind(index, KINDS[(at + (back ? 3 : 1)) % KINDS.length]);
}

/** Adds a part heading with an empty line under it. */
export function addPart(name: string): void {
  remember();
  const index = state.active;
  const replaces = index > 0 && blocks()[index].type !== 'tab' && isEmpty(blocks()[index]);
  const at = replaces ? index : index + 1;
  blocks().splice(at, replaces ? 1 : 0, line(name, 'section'), line());
  render();
  focusBlock(at + 1);
}

/** Goes to the chord line above a word, making one when there is none. */
export function chordAbove(index: number, caret: number): void {
  const block = blocks()[index];
  if (block.type === 'tab') return;
  const word = block.text.lastIndexOf(' ', caret - 1) + 1;
  const above = blocks()[index - 1];
  remember();
  if (index > 1 && above.type !== 'tab' && (isEmpty(above) || kindOf(state.song, index - 1) === 'chords')) {
    if (isEmpty(above)) blocks()[index - 1] = line('', 'chords');
    render();
    return focusColumn(index - 1, word, true);
  }
  blocks().splice(index, 0, line('', 'chords'));
  render();
  focusColumn(index, word, true);
}

export function changeRepeat(count: number): void {
  remember();
  setRepeat(state.song, state.active, count);
  const block = blocks()[state.active];
  const element = elementOf(state.active);
  if (block.type !== 'tab' && element instanceof HTMLTextAreaElement && element.value !== block.text) element.value = block.text;
  repaint(state.active);
  changed();
}

/** Takes out a whole tab. The cursor goes to the line below it, or else to the one above. */
export function deleteTab(index: number): void {
  remember();
  blocks().splice(index, 1, ...(index === 0 ? [line()] : [])); // a song always has its title line
  const below = blocks()[index];
  const isLineBelow = !!below && below.type !== 'tab';
  state.active = isLineBelow ? index : Math.max(0, index - 1);
  render();
  focusBlock(state.active, { caret: isLineBelow ? 0 : END });
}

/** Goes on below a tab: to the empty line there, or to a new one. */
export function leaveTab(index: number): void {
  const next = blocks()[index + 1];
  if (next && next.type !== 'tab' && isEmpty(next)) return focusBlock(index + 1);
  remember();
  insertAfter(index, line());
}
