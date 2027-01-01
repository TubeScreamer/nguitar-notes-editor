import { correctWhileTyping, jumpAhead, keepChordsInPlace, notChords } from '../core/chords';
import { decideFollowing, kindOf, line, newTab, tidyLine, timesLabel, withTimes, type Kind, type Line } from '../core/song';
import { escapeHtml } from '../core/output';
import { chordAbove, insertAfter, nextKind } from './commands';
import { hasCommand } from './dom';
import { selectLines } from './selection';
import { END, activate, focusBlock, focusColumn, isDrawing, render, widthForNewTab } from './sheet';
import { blocks, changed, remember, state } from './state';

const PLACEHOLDERS: Partial<Record<Kind, string>> = {
  text: 'Type here, or press Tab to change the line type',
  section: 'Verse, Chorus 2, Bridge *2',
};

const lineAt = (index: number) => blocks()[index] as Line;
const caretIn = (element: HTMLTextAreaElement, at: number) => element.setSelectionRange(at, at);

export function paintLine(element: HTMLTextAreaElement, index: number): void {
  const kind = kindOf(state.song, index);
  element.className = `line ${kind}`;
  element.placeholder = kind === 'title' ? 'Song title' : document.activeElement === element ? (PLACEHOLDERS[kind] ?? '') : '';
  element.style.height = 'auto';
  const times = paintTimes(element, kind === 'chords' ? timesLabel(lineAt(index)) : '');
  const height = Math.max(element.scrollHeight, times?.offsetHeight ?? 0);
  element.style.height = `${height}px`;
  if (times) Object.assign(times.style, { height: `${height}px`, marginTop: `-${height}px` });
}

/** Shows how often a chord line is played, behind its chords and out of reach of the cursor. */
function paintTimes(element: HTMLTextAreaElement, label: string): HTMLElement | null {
  const next = element.nextElementSibling;
  const shown = next instanceof HTMLElement && next.className === 'times' ? next : null;
  if (!label) return shown?.remove() ?? null;
  const times = shown ?? document.createElement('div');
  times.className = 'times';
  times.style.height = 'auto';
  times.innerHTML = `<span aria-hidden="true">${escapeHtml(element.value)}</span>  ${label}`;
  if (!shown) element.after(times);
  return times;
}

/** While a chord line is being edited, the chords behind the caret keep their places. */
let editingChords = false;
/** Where the last typed letter went. Letters typed on from there belong to the same step back. */
let typedTo: number | null = null;

export function mountLine(element: HTMLTextAreaElement, index: number): void {
  element.rows = 1;
  element.spellcheck = false;
  element.value = lineAt(index).text;
  paintLine(element, index);
  element.addEventListener('focus', () => {
    editingChords = kindOf(state.song, index) === 'chords';
    typedTo = null;
    if (state.selection) selectLines(null);
    activate(index);
    paintLine(element, index);
  });
  element.addEventListener('blur', () => {
    // the window or browser tab lost the focus, not the line: the owner will go on here
    if (isDrawing() || document.activeElement === element) return;
    tidyLine(state.song, index);
    element.value = lineAt(index).text;
    paintLine(element, index);
    changed();
  });
  element.addEventListener('input', (event) => onInput(event as InputEvent, element, index));
  element.addEventListener('keydown', (event) => onKey(event, element, index));
}

function onInput(event: InputEvent, element: HTMLTextAreaElement, index: number): void {
  const edited = lineAt(index);
  const before = edited.text;
  const wereChords = kindOf(state.song, index) === 'chords';
  const caret = element.selectionStart;
  const isLetter = event.inputType === 'insertText' && !!event.data?.trim();
  if (!isLetter || typedTo !== caret - 1) remember();
  typedTo = isLetter ? caret : null;
  if (element.value.includes('\n')) return splitLines(element.value, index);
  let text = element.value;
  if (wereChords || editingChords) text = keepChordsInPlace(before, text, caret);
  // "A" may be the first word of a lyric, so the next word keeps its small letter for now
  const followed = edited.follows;
  decideFollowing(edited, text, true);
  const mayBeWords = followed && (edited.follows || edited.type === 'text');
  if (wereChords && !mayBeWords && before.trim() !== 'A') text = correctWhileTyping(text, caret);
  setText(element, index, text, caret);
  editingChords = kindOf(state.song, index) === 'chords' || (!mayBeWords && (wereChords || editingChords) && notChords(text).length === 1);
}

function setText(element: HTMLTextAreaElement, index: number, text: string, caret: number): void {
  lineAt(index).text = text;
  if (element.value !== text || element.selectionStart !== caret) {
    element.value = text;
    caretIn(element, caret);
  }
  paintLine(element, index);
  changed();
}

/** Several lines were pasted into one. */
function splitLines(text: string, index: number): void {
  const [first, ...others] = text.split(/\r?\n/);
  blocks().splice(index, 1, { ...lineAt(index), text: first }, ...others.map((other) => line(other)));
  for (let i = index; i <= index + others.length; i++) tidyLine(state.song, i);
  render();
  focusBlock(index + others.length, { caret: END });
}

function onKey(event: KeyboardEvent, element: HTMLTextAreaElement, index: number): void {
  if (event.isComposing || hasCommand(event) || !useKey(event, element, index)) return;
  event.preventDefault();
}

/** Returns whether the key means something else here than in any other text field. */
function useKey({ key, shiftKey, altKey }: KeyboardEvent, element: HTMLTextAreaElement, index: number): boolean {
  const { selectionStart: start, selectionEnd: end } = element;
  if (altKey) {
    if (key !== 'ArrowUp' || index === 0) return false;
    chordAbove(index, start);
    return true;
  }
  switch (key) {
    case 'Tab':
      onTabKey(element, index, shiftKey);
      return true;
    case 'Enter':
      onEnter(element, index);
      return true;
    case 'Backspace':
      if (start > 0 || end > 0 || index === 0) return false;
      joinWithPrevious(index);
      return true;
    default:
      return key.startsWith('Arrow') && onArrow(key, shiftKey, element, index);
  }
}

function onTabKey(element: HTMLTextAreaElement, index: number, back: boolean): void {
  const text = element.value;
  if (index > 0 && !text.trim()) return nextKind(index, back);
  if (back) return;
  remember();
  decideFollowing(lineAt(index), text);
  const { selectionStart: start, selectionEnd: end } = element;
  const moved = kindOf(state.song, index) === 'chords' ? jumpAhead(text, start, end) : { text: `${text.slice(0, start)}    ${text.slice(end)}`, caret: start + 4 };
  setText(element, index, moved.text, moved.caret);
}

function onEnter(element: HTMLTextAreaElement, index: number): void {
  const text = element.value;
  remember();
  if (index > 0 && text.trim().toLowerCase() === 'tab') {
    blocks()[index] = newTab(widthForNewTab());
    render();
    return focusBlock(index);
  }
  if (index > 0 && element.selectionEnd === 0 && text.trim()) {
    blocks().splice(index, 0, line()); // room above; the line itself stays what it is
    render();
    return focusBlock(index + 1);
  }
  const here = lineAt(index);
  const rest = line(text.slice(element.selectionEnd));
  here.text = text.slice(0, element.selectionStart);
  if (here.repeat && rest.text.trim()) { // the count stands at the end, so it goes along
    rest.repeat = here.repeat;
    delete here.repeat;
  }
  tidyLine(state.song, index);
  if (kindOf(state.song, index) === 'chords') Object.assign(rest, { type: 'chords' }, !rest.text.trim() && { follows: true });
  if (here.follows) blocks()[index] = line(); // nothing was written here
  insertAfter(index, rest);
}

function joinWithPrevious(index: number): void {
  const here = lineAt(index);
  const previous = blocks()[index - 1];
  const isEmpty = !here.text.trim();
  remember();
  if (here.type !== 'text' && !here.follows && isEmpty) {
    blocks()[index] = line();
    render();
    return focusBlock(index);
  }
  if (previous.type === 'tab') {
    if (isEmpty) {
      blocks().splice(index, 1);
      render();
    }
    return focusBlock(index - 1);
  }
  if (index > 1 && !previous.text.trim()) {
    blocks().splice(index - 1, 1); // the line itself stays what it is
    render();
    return focusBlock(index - 1);
  }
  const caret = previous.text.length;
  if (here.repeat && kindOf(state.song, index - 1) === 'chords') Object.assign(previous, { type: 'chords', repeat: here.repeat });
  else if (here.repeat) here.text = withTimes(here);
  previous.text += here.text;
  blocks().splice(index, 1);
  render();
  focusBlock(index - 1, { caret });
}

const ONE_ROW = 45; // pixels; the title needs 37, and two rows of words 48

function onArrow(key: string, shift: boolean, element: HTMLTextAreaElement, index: number): boolean {
  const { selectionStart: start, selectionEnd: end, value } = element;
  const vertical = key === 'ArrowUp' || key === 'ArrowDown';
  if (shift) {
    if (vertical) selectLines(index, index);
    return vertical;
  }
  if (vertical) {
    const isAtEdge = start === end && start === (key === 'ArrowUp' ? 0 : value.length);
    if (element.scrollHeight >= ONE_ROW && !isAtEdge) return false; // inside a wrapped line
    const to = index + (key === 'ArrowUp' ? -1 : 1);
    const target = blocks()[to];
    if (!target) return key === 'ArrowDown';
    if (target.type === 'tab') focusBlock(to, { row: to < index ? 5 : 0 });
    else focusColumn(to, start, to < index && kindOf(state.song, index) === 'text' && !!value.trim());
    return true;
  }
  if (key === 'ArrowLeft' && start === 0 && end === 0 && index > 0) focusBlock(index - 1, { caret: END });
  else if (key === 'ArrowRight' && start === value.length && blocks()[index + 1]) focusBlock(index + 1);
  else return false;
  return true;
}
