import { correctChord, prefersFlats, shapeFrets, transposeChord } from './chords';
import type { Place, Tab } from './song';
import { LANES, emptyColumn, hasNotes, isBlank, isSign, type Cell, type Column } from './tab';

export const FIRST_ROW = -3;
export const LAST_ROW = 5;
const CHORD_ROW = -2;
const TEXT_ROW = -3;
const HIGHEST_FRET = 24;
/** A note ending in one of these waits for the fret it leads to. */
const WAITS = /[hpbr/\\]$/;

export const readAt = (cell: Cell, row: number): string => (isSign(cell) ? '' : row < 0 ? cell[LANES[row + 3]] : cell.notes[row]);
function writeAt(column: Column, row: number, value: string): void {
  if (row < 0) column[LANES[row + 3]] = value;
  else column.notes[row] = value;
}

const correctChords = (text: string) => text.trim().split(/\s+/).map(correctChord).join(' ');

/** Keeps one empty column at the end, where typing goes on. */
export function keepOpenEnd(tab: Tab): void {
  const last = tab.columns.at(-1);
  if (!last || !isBlank(last)) tab.columns.push(emptyColumn());
}

/** Corrects the chord above the current note once the owner moves away from it. */
export function tidyChord(tab: Tab): void {
  const cell = tab.columns[tab.cursor.column];
  if (tab.cursor.row === CHORD_ROW && cell && !isSign(cell)) cell.chord = correctChords(cell.chord);
}

/** Puts the cursor somewhere else, and ends a selection. */
export function goTo(tab: Tab, place: Partial<Place>): void {
  tidyChord(tab);
  tab.anchor = null;
  Object.assign(tab.cursor, place, { fresh: true });
}

export function moveOn(tab: Tab): void {
  tidyChord(tab);
  tab.cursor.column++;
  tab.cursor.fresh = true;
  if (tab.cursor.column >= tab.columns.length) tab.columns.push(emptyColumn());
}

/** Goes to an empty column right after this one, making one when the next is taken. */
function openNext(tab: Tab): Column {
  const at = ++tab.cursor.column;
  if (!tab.columns[at] || !isBlank(tab.columns[at])) tab.columns.splice(at, 0, emptyColumn());
  return tab.columns[at] as Column;
}

export function insertColumn(tab: Tab): void {
  tab.columns.splice(tab.cursor.column, 0, emptyColumn());
  tab.cursor.fresh = true;
}

/** The column under the cursor; on a bar line, a new column in front of it. */
function currentColumn(tab: Tab): Column {
  const cell = tab.columns[tab.cursor.column];
  if (!isSign(cell)) return cell;
  insertColumn(tab);
  return tab.columns[tab.cursor.column] as Column;
}

/** Enters one typed character. Returns what is wrong when it cannot be used here. */
export function enterKey(tab: Tab, key: string): string | null {
  const { cursor } = tab;
  const onStrings = cursor.row >= 0;
  if (onStrings) cursor.string = cursor.row;
  if (onStrings && key === '|') {
    if (isBlank(tab.columns[cursor.column])) tab.columns[cursor.column] = key;
    else tab.columns.splice(++cursor.column, 0, key);
    moveOn(tab);
    return null;
  }
  if (!onStrings) enterAbove(tab, key);
  else if (key === 'x') enterMute(tab);
  else if (/\d/.test(key)) enterDigit(tab, key);
  else if (!enterTechnique(tab, key)) return `Type a fret number first, then ${key}`;
  cursor.fresh = false;
  return null;
}

function enterAbove(tab: Tab, key: string): void {
  const { row, fresh } = tab.cursor;
  const column = currentColumn(tab);
  const value = (fresh && row !== TEXT_ROW ? '' : readAt(column, row)) + key;
  writeAt(column, row, row === CHORD_ROW && value.length === 1 && value !== 'x' ? value.toUpperCase().replace('X', 'x') : value);
}

function enterMute(tab: Tab): void {
  let column = currentColumn(tab);
  if (column.notes[tab.cursor.row] && !tab.cursor.fresh) column = openNext(tab);
  column.notes[tab.cursor.row] = 'x';
}

/** 1 then 2 is fret 12; 5 then 7 is two notes. */
function enterDigit(tab: Tab, digit: string): void {
  const { row, fresh } = tab.cursor;
  const column = currentColumn(tab);
  const note = column.notes[row];
  const fret = note.match(/\d+$/)?.[0] ?? '';
  const joins = fret ? fret !== '0' && Number(fret + digit) <= HIGHEST_FRET : WAITS.test(note);
  if (fresh || !note) column.notes[row] = digit;
  else if (joins) column.notes[row] = note + digit;
  else openNext(tab).notes[row] = digit;
}

function enterTechnique(tab: Tab, key: string): boolean {
  const { cursor } = tab;
  const here = tab.columns[cursor.column];
  if (!readAt(here, cursor.row)) {
    const before = tab.columns[cursor.column - 1];
    if (isSign(here) || !before || !readAt(before, cursor.row)) return false;
    cursor.column--;
  }
  const column = tab.columns[cursor.column] as Column;
  column.notes[cursor.row] = column.notes[cursor.row].replace(WAITS, '') + key;
  return true;
}

/** A click on the fretboard: the next note, or one more note in the same column when stacking. */
export function pressFret(tab: Tab, string: number, fret: number, stack: boolean): void {
  const { cursor } = tab;
  const cell = tab.columns[cursor.column];
  const note = readAt(cell, string);
  let column = cell as Column;
  if (!isSign(cell) && stack) cell.notes[string] = note === String(fret) ? '' : String(fret);
  else if (WAITS.test(note)) column.notes[string] = note + fret;
  else {
    if (isSign(cell) || (hasNotes(cell) && !cursor.fresh)) column = openNext(tab);
    column.notes[string] = String(fret);
  }
  Object.assign(cursor, { row: string, string, fresh: false });
}

export interface Range {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export function selectedRange(tab: Tab): Range | null {
  const { anchor, cursor } = tab;
  return anchor && {
    left: Math.min(anchor.column, cursor.column), right: Math.max(anchor.column, cursor.column),
    top: Math.min(anchor.row, cursor.row), bottom: Math.max(anchor.row, cursor.row),
  };
}

/** Puts an effect over the selected notes, or takes it off when all of them have it. */
export function toggleEffect(tab: Tab, effect: string): void {
  const range = selectedRange(tab);
  let { left, right } = range ?? { left: tab.cursor.column, right: tab.cursor.column };
  if (!range && !hasNotes(tab.columns[left]) && left > 0 && !isSign(tab.columns[left - 1])) left = right = left - 1;
  const columns = tab.columns.slice(left, right + 1).filter((cell): cell is Column => !isSign(cell));
  const remove = columns.every((column) => column.effect === effect);
  for (const column of columns) column.effect = remove ? '' : effect;
}

/** The Tab key: one empty column between two notes. Backwards it only goes back. */
export function leaveGap(tab: Tab, back: boolean): void {
  const { cursor } = tab;
  if (back) return goTo(tab, { column: Math.max(0, cursor.column - 1) });
  const wasNote = cursor.row >= 0 && hasNotes(tab.columns[cursor.column]);
  moveOn(tab);
  if (wasNote) moveOn(tab);
}

/** Goes up to write above the current note, or above the note just played when this column is empty. */
export function goAbove(tab: Tab, row: number): void {
  const { cursor } = tab;
  const before = tab.columns[cursor.column - 1];
  const column = isBlank(tab.columns[cursor.column]) && before && hasNotes(before) ? cursor.column - 1 : cursor.column;
  cursor.string = cursor.row;
  goTo(tab, { column, row });
}

/** Done above the strings: on to the next note, unless what was written still waits for its own. */
export function goBackDown(tab: Tab): void {
  if (hasNotes(tab.columns[tab.cursor.column])) moveOn(tab);
  goTo(tab, { row: tab.cursor.string });
}

/** Backspace: the last character here, or else the empty column or sign itself. */
export function eraseBack(tab: Tab): void {
  const { cursor } = tab;
  const cell = tab.columns[cursor.column];
  const value = readAt(cell, cursor.row);
  if (value) writeAt(cell as Column, cursor.row, value.slice(0, -1));
  else {
    if (isSign(cell) || isBlank(cell)) tab.columns.splice(cursor.column, 1);
    cursor.column = Math.max(0, cursor.column - 1);
  }
  cursor.fresh = false;
  keepOpenEnd(tab);
}

/** Delete: everything at this place, or else the empty column or sign itself. */
export function deleteHere(tab: Tab): void {
  const { cursor } = tab;
  const cell = tab.columns[cursor.column];
  if (isSign(cell) || isBlank(cell)) tab.columns.splice(cursor.column, 1);
  else writeAt(cell, cursor.row, '');
  cursor.fresh = true;
  keepOpenEnd(tab);
}

/** The columns with every fret and every chord above them some half steps higher, or what makes that impossible. */
export function transposed(tab: Tab, steps: number): Cell[] | string {
  const cells = tab.columns.map((cell) => (isSign(cell) ? cell : { ...cell, chord: correctChords(cell.chord) }));
  const columns = cells.filter((cell): cell is Column => !isSign(cell));
  const chords = columns.flatMap(({ chord }) => chord.split(' ').filter(Boolean));
  const frets = [...columns.flatMap(({ notes }) => notes.join(' ').match(/\d+/g) ?? []).map(Number), ...chords.flatMap(shapeFrets)];
  if (!frets.length && !chords.length) return 'There are no notes in this tab to transpose yet.';
  if (frets.some((fret) => fret + steps < 0)) return 'This tab cannot go lower: it has an open string (0).';
  if (frets.some((fret) => fret + steps > HIGHEST_FRET)) return `This tab cannot go higher: fret ${HIGHEST_FRET} is the last one.`;
  const flats = prefersFlats(chords);
  return cells.map((cell) =>
    isSign(cell)
      ? cell
      : {
          ...cell,
          notes: cell.notes.map((note) => note.replace(/\d+/g, (fret) => String(Number(fret) + steps))),
          chord: cell.chord.split(' ').map((chord) => transposeChord(chord, steps, flats)).join(' '),
        },
  );
}

/** Selects the bar the cursor is in. */
export function selectBar(tab: Tab): void {
  const at = tab.cursor.column;
  if (isSign(tab.columns[at])) return;
  let left = at;
  let right = at;
  while (left > 0 && !isSign(tab.columns[left - 1])) left--;
  while (right < tab.columns.length - 1 && !isSign(tab.columns[right + 1])) right++;
  if (right === tab.columns.length - 1 && right > left && isBlank(tab.columns[right])) right--;
  tab.anchor = { column: left, row: FIRST_ROW };
  Object.assign(tab.cursor, { column: right, row: LAST_ROW, fresh: true });
}

export interface CopiedCells {
  top: number;
  bottom: number;
  cells: Cell[];
}

const allStrings = (range: { top: number; bottom: number }) => range.top <= 0 && range.bottom === LAST_ROW;

/** The selected notes, or the one under the cursor. All six strings bring along what stands above them. */
export function copyCells(tab: Tab): CopiedCells {
  const { column, row } = tab.cursor;
  const range = selectedRange(tab) ?? { left: column, right: column, top: row, bottom: row };
  const top = allStrings(range) ? FIRST_ROW : range.top;
  const cells = tab.columns.slice(range.left, range.right + 1).map((cell): Cell => {
    if (isSign(cell)) return cell;
    const copy = emptyColumn();
    for (let r = top; r <= range.bottom; r++) writeAt(copy, r, readAt(cell, r));
    return copy;
  });
  return { top, bottom: range.bottom, cells };
}

/** Removes the selected notes. Whole columns close up; a few strings leave their gap. */
export function cutCells(tab: Tab): void {
  const range = selectedRange(tab) ?? { left: tab.cursor.column, right: tab.cursor.column, top: tab.cursor.row, bottom: tab.cursor.row };
  if (allStrings(range)) tab.columns.splice(range.left, range.right - range.left + 1);
  else
    for (const cell of tab.columns.slice(range.left, range.right + 1))
      if (!isSign(cell)) for (let r = range.top; r <= range.bottom; r++) writeAt(cell, r, '');
  goTo(tab, { column: range.left, row: range.top });
  keepOpenEnd(tab);
}

/** How many rows lower the cells land, when only some strings were copied. */
function rowShift(from: CopiedCells, to: Place): number {
  if (allStrings(from) || from.top < 0 !== to.row < 0) return 0;
  const lowest = from.bottom < 0 ? -1 : LAST_ROW;
  const highest = from.top < 0 ? FIRST_ROW : 0;
  return Math.max(highest - from.top, Math.min(lowest - from.bottom, to.row - from.top));
}

/** Pastes at the cursor, or right after the selected notes. When something is already there, it makes room first. */
export function pasteCells(tab: Tab, copied: CopiedCells): void {
  const selected = selectedRange(tab);
  if (selected) goTo(tab, { column: selected.right + 1, row: selected.top });
  const start = tab.cursor.column;
  const shift = rowShift(copied, tab.cursor);
  const taken = copied.cells.some((cell, i) => {
    const target = tab.columns[start + i];
    if (!target) return false;
    if (isSign(target) || isSign(cell)) return !(isSign(target) && isSign(cell));
    for (let r = copied.top; r <= copied.bottom; r++) if (readAt(cell, r) && readAt(target, r + shift)) return true;
    return false;
  });
  if (taken) tab.columns.splice(start, 0, ...copied.cells.map(emptyColumn));
  copied.cells.forEach((cell, i) => {
    const at = start + i;
    if (!tab.columns[at]) tab.columns.push(emptyColumn());
    if (isSign(cell)) tab.columns[at] = cell;
    else for (let r = copied.top; r <= copied.bottom; r++) if (readAt(cell, r)) writeAt(tab.columns[at] as Column, r + shift, readAt(cell, r));
  });
  goTo(tab, { column: start + copied.cells.length });
  keepOpenEnd(tab);
}
