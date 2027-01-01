import { correctWhileTyping, jumpAhead, keepChordsInPlace, notChords } from '../core/chords';
import { kindOf, line, newTab, tidyLine, type Kind, type Line } from '../core/song';
import { chordAbove, insertAfter, nextKind } from './commands';
import { hasCommand } from './dom';
import { selectLines } from './selection';
import { END, activate, focusBlock, focusColumn, isDrawing, render, widthForNewTab } from './sheet';
import { blocks, changed, remember, state } from './state';

const PLACEHOLDERS: Partial<Record<Kind, string>> = {
  text: 'Type here, or press Tab to change the line type',
  chords: 'am  d#  gsus2  x3555x',
  section: 'Verse, Chorus 2, Bridge x2',
};

const lineAt = (index: number) => blocks()[index] as Line;
const caretIn = (element: HTMLTextAreaElement, at: number) => element.setSelectionRange(at, at);

export function paintLine(element: HTMLTextAreaElement, index: number): void {
  const kind = kindOf(state.song, index);
  element.className = `line ${kind}`;
  element.placeholder = kind === 'title' ? 'Song title' : document.activeElement === element ? PLACEHOLDERS[kind]! : '';
  element.style.height = 'auto';
  element.style.height = `${element.scrollHeight}px`;
}

/** While a chord line is being edited, the chords behind the caret keep their places. */
let editingChords = false;

export function mountLine(element: HTMLTextAreaElement, index: number): void {
  element.rows = 1;
  element.spellcheck = false;
  element.value = lineAt(index).text;
  paintLine(element, index);
  element.addEventListener('focus', () => {
    editingChords = kindOf(state.song, index) === 'chords';
    if (state.selection) selectLines(null);
    activate(index);
    paintLine(element, index);
  });
  element.addEventListener('blur', () => {
    if (isDrawing()) return;
    tidyLine(state.song, index);
    element.value = lineAt(index).text;
    paintLine(element, index);
    changed();
  });
  element.addEventListener('input', () => onInput(element, index));
  element.addEventListener('keydown', (event) => onKey(event, element, index));
}

function onInput(element: HTMLTextAreaElement, index: number): void {
  const edited = lineAt(index);
  const before = edited.text;
  const wereChords = kindOf(state.song, index) === 'chords';
  const caret = element.selectionStart;
  remember();
  if (element.value.includes('\n')) return splitLines(element.value, index);
  let text = element.value;
  if (wereChords || editingChords) text = keepChordsInPlace(before, text, caret);
  // "A" may be the first word of a lyric, so the next word keeps its small letter for now
  if (wereChords && before.trim() !== 'A') text = correctWhileTyping(text, caret);
  setText(element, index, text, caret);
  editingChords = kindOf(state.song, index) === 'chords' || ((wereChords || editingChords) && notChords(text).length === 1);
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
  if (event.isComposing || hasCommand(event)) return;
  const { key, shiftKey, altKey } = event;
  const { selectionStart: start, selectionEnd: end } = element;
  const handled = altKey
    ? key === 'ArrowUp' && index > 0 && (chordAbove(index, start), true)
    : key === 'Tab'
      ? (onTabKey(element, index, shiftKey), true)
      : key === 'Enter'
        ? (onEnter(element, index), true)
        : key === 'Backspace'
          ? start === 0 && end === 0 && index > 0 && (joinWithPrevious(index), true)
          : key.startsWith('Arrow') && onArrow(key, shiftKey, element, index);
  if (handled) event.preventDefault();
}

function onTabKey(element: HTMLTextAreaElement, index: number, back: boolean): void {
  const text = element.value;
  if (index > 0 && !text.trim()) return nextKind(index, back);
  if (back) return;
  remember();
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
  lineAt(index).text = text.slice(0, element.selectionStart);
  tidyLine(state.song, index);
  insertAfter(index, line(text.slice(element.selectionEnd)));
}

function joinWithPrevious(index: number): void {
  const here = lineAt(index);
  const previous = blocks()[index - 1];
  const isEmpty = !here.text.trim();
  remember();
  if (here.type !== 'text' && isEmpty) {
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
  const caret = previous.text.length;
  previous.text += here.text;
  blocks().splice(index, 1);
  render();
  focusBlock(index - 1, { caret });
}

const ONE_ROW = 60; // pixels; a wrapped line is taller and moves its own cursor

function onArrow(key: string, shift: boolean, element: HTMLTextAreaElement, index: number): boolean {
  const { selectionStart: start, selectionEnd: end, value } = element;
  const vertical = key === 'ArrowUp' || key === 'ArrowDown';
  if (shift) {
    if (vertical) selectLines(index, index);
    return vertical;
  }
  if (vertical) {
    if (element.scrollHeight >= ONE_ROW) return false;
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
