import { expect, test } from '@playwright/test';
import { newTab, type Tab } from '../../src/core/song';
import { emptyColumn, isSign, written } from '../../src/core/tab';
import { copyCells, cutCells, deleteHere, enterKey, eraseBack, goAbove, goBackDown, goTo, leaveGap, moveOn, pasteCells, pressFret, selectBar, selectedRange, toggleEffect, transposed } from '../../src/core/tab-edit';

/** Types on the G string. A space moves on to the next column, as in the editor. */
function typed(keys: string, tab: Tab = newTab(68)): Tab {
  for (const key of keys) key === ' ' ? moveOn(tab) : enterKey(tab, key);
  return tab;
}
const onString = (tab: Tab, string: number) => written(tab).map((cell) => (isSign(cell) ? cell : cell.notes[string] || '.')).join(' ');
const select = (tab: Tab, from: [number, number], to: [number, number]) => {
  tab.anchor = { column: from[0], row: from[1] };
  Object.assign(tab.cursor, { column: to[0], row: to[1], fresh: true });
};

const digits: [keys: string, notes: string][] = [
  ['57', '5 7'], ['12', '12'], ['24', '24'], ['27', '2 7'], ['05', '0 5'], ['123', '12 3'], ['5757', '5 7 5 7'], ['1 2', '1 2'],
  ['5h7', '5h7'], ['7b9r7', '7b9r7'], ['5h12', '5h12'], ['10/12', '10/12'], ['5x7', '5 x 7'], ['5hp7', '5p7'], ['5|7', '5 | 7'],
];
for (const [keys, notes] of digits)
  test(`typing ${keys} gives ${notes}`, () => expect(onString(typed(keys), 2)).toBe(notes));

test('a technique after moving on joins the note just left', () => {
  expect(onString(typed('5 h7'), 2)).toBe('5h7');
});

test('a technique without a fret before it is refused and changes nothing', () => {
  const tab = newTab(68);
  expect(enterKey(tab, 'h')).toContain('fret');
  expect(written(tab)).toEqual([]);
});

test('notes on several strings stack in one column', () => {
  const tab = newTab(68);
  for (const [row, fret] of [[5, '5'], [4, '7'], [3, '7']] as const) {
    goTo(tab, { column: 0, row });
    enterKey(tab, fret);
  }
  expect(written(tab)).toHaveLength(1);
  expect([3, 4, 5].map((string) => onString(tab, string))).toEqual(['7', '7', '5']);
});

test('a chord typed above a note is corrected when it is left', () => {
  const tab = typed('5');
  tab.cursor.row = -2;
  tab.cursor.fresh = true;
  for (const key of 'f#m7') enterKey(tab, key);
  moveOn(tab);
  expect(tab.columns[0]).toMatchObject({ chord: 'F#m7' });
});

test('an effect covers the selected notes, and the same button takes it off', () => {
  const tab = typed('5 7|9');
  select(tab, [0, 2], [3, 2]);
  const effects = () => written(tab).filter((cell) => !isSign(cell)).map((cell) => (isSign(cell) ? '' : cell.effect));
  toggleEffect(tab, 'P.S.');
  expect(effects()).toEqual(['P.S.', 'P.S.', 'P.S.']);
  toggleEffect(tab, 'P.S.');
  expect(effects()).toEqual(['', '', '']);
});

test('an effect right after moving on belongs to the note just played', () => {
  const tab = typed('5 ');
  toggleEffect(tab, '~');
  expect(tab.columns[0]).toMatchObject({ effect: '~' });
});

test('the fretboard adds notes one after another, or stacks them', () => {
  const tab = newTab(68);
  pressFret(tab, 2, 5, false);
  pressFret(tab, 1, 7, false);
  pressFret(tab, 2, 9, true);
  expect([onString(tab, 1), onString(tab, 2)]).toEqual(['. 7', '5 9']);
  enterKey(tab, 'h');
  pressFret(tab, 2, 12, false);
  expect(onString(tab, 2)).toBe('5 9h12');
});

test('cutting whole columns closes the gap, cutting some strings leaves it', () => {
  const whole = typed('5 7 9');
  select(whole, [1, 0], [1, 5]);
  cutCells(whole);
  expect(onString(whole, 2)).toBe('5 9');
  const strings = typed('5 7 9');
  pressFret(strings, 3, 3, true);
  select(strings, [0, 2], [2, 2]);
  cutCells(strings);
  expect([onString(strings, 2), onString(strings, 3)]).toEqual(['. . .', '. . 3']);
});

test('the Tab key leaves one empty column between two notes', () => {
  const tab = typed('5');
  leaveGap(tab, false);
  typed('7', tab);
  expect(onString(tab, 2)).toBe('5 . 7');
  leaveGap(tab, true);
  expect(tab.cursor.column).toBe(1);
});

test('Backspace takes the last character, Delete the whole note, and both then the empty column', () => {
  const back = typed('5 12');
  for (const notes of ['5 1', '5', '5']) {
    eraseBack(back);
    expect(onString(back, 2)).toBe(notes);
  }
  const whole = typed('5h7 9');
  goTo(whole, { column: 0 });
  deleteHere(whole);
  expect(onString(whole, 2)).toBe('. 9');
  deleteHere(whole);
  expect(onString(whole, 2)).toBe('9');
  deleteHere(whole);
  deleteHere(whole);
  expect(whole.columns).toEqual([emptyColumn()]);
});

test('writing above belongs to the note just played, and afterwards the cursor is back on its string', () => {
  const tab = newTab(68);
  goTo(tab, { row: 5 });
  typed('3 ', tab);
  goAbove(tab, -2);
  for (const key of 'emin7') enterKey(tab, key);
  goBackDown(tab);
  expect(tab.columns[0]).toMatchObject({ chord: 'Em7' });
  expect(tab.cursor).toMatchObject({ column: 1, row: 5 });
});

test('copied strings can be pasted lower, and pasting over notes makes room first', () => {
  const tab = typed('5 7');
  select(tab, [0, 2], [1, 2]);
  const copied = copyCells(tab);
  goTo(tab, { column: 0, row: 4 });
  pasteCells(tab, copied);
  expect([onString(tab, 2), onString(tab, 4)]).toEqual(['5 7', '5 7']);
  goTo(tab, { column: 0, row: 2 });
  pasteCells(tab, copied);
  expect(onString(tab, 2)).toBe('5 7 5 7');
});

test('with notes selected, pasting goes right after them', () => {
  const tab = typed('5 7|9');
  select(tab, [0, 0], [1, 5]);
  pasteCells(tab, copyCells(tab));
  expect(onString(tab, 2)).toBe('5 7 5 7 | 9');
});

test('a copied bar keeps its chord, its effect and its bar line', () => {
  const tab = typed('5 7|9');
  Object.assign(tab.columns[0], { chord: 'Am', effect: '~' });
  typed('|', tab);
  tab.cursor.column = 0;
  selectBar(tab);
  expect(selectedRange(tab)).toEqual({ left: 0, right: 1, top: -3, bottom: 5 });
  select(tab, [0, 0], [4, 5]);
  const other = newTab(68);
  pasteCells(other, copyCells(tab));
  expect(onString(other, 2)).toBe('5 7 | 9 |');
  expect(other.columns[0]).toMatchObject({ chord: 'Am', effect: '~' });
});

/** The tab some half steps higher or lower. */
function moved(tab: Tab, steps: number): Tab {
  const columns = transposed(tab, steps);
  if (typeof columns === 'string') throw new Error(columns);
  return { ...tab, columns };
}

test('transposing moves every fret, also inside techniques, and nothing else', () => {
  const tab = typed('5h7|7b9r7 x 9/12');
  tab.repeat = 4;
  Object.assign(tab.columns[0], { chord: 'Am', text: 'Riff 2', effect: 'P.S.' });
  const up = moved(tab, 1);
  expect(onString(up, 2)).toBe('6h8 | 8b10r8 x 10/13');
  expect(up.columns[0]).toMatchObject({ chord: 'A#m', text: 'Riff 2', effect: 'P.S.' });
  expect(up.repeat).toBe(4);
  expect(onString(moved(tab, -5), 2)).toBe('0h2 | 2b4r2 x 4/7');
  expect(onString(tab, 2)).toBe('5h7 | 7b9r7 x 9/12'); // the tab itself is left alone
});

test('up and down again gives the same tab', () => {
  const tab = typed('9 10b12|0 3');
  Object.assign(tab.columns[0], { chord: 'x35553 D/F#' });
  expect(moved(moved(tab, 1), -1).columns).toEqual(tab.columns);
});

test('a chord above a tab that is still being typed is corrected and moved', () => {
  const tab = typed('5');
  Object.assign(tab.columns[0], { chord: 'am' });
  expect(moved(tab, 2).columns[0]).toMatchObject({ chord: 'Bm' });
});

test('a tab that would run off the neck is not transposed', () => {
  expect(transposed(typed('5 0 7'), -1)).toContain('open string');
  expect(transposed(typed('7h9'), -8)).toContain('open string');
  expect(transposed(typed('12 24'), 1)).toContain('fret 24');
  const shape = typed('5');
  Object.assign(shape.columns[0], { chord: 'x02210' });
  expect(transposed(shape, -1)).toContain('open string');
  expect(transposed(newTab(68), 1)).toContain('no notes');
});
