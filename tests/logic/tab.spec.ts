import { expect, test } from '@playwright/test';
import { newTab, type Tab } from '../../src/core/song';
import { NO_LIMIT, emptyColumn, tabText, type Cell } from '../../src/core/tab';
import { TUNINGS, type Tuning } from '../../src/core/tunings';

/** Columns from short notes: "D5/7" is 5/7 on the D string, "|" and ":" are signs, "+" stacks notes. */
const STRINGS = ['e', 'B', 'G', 'D', 'A', 'E'];
function columns(short: string): Cell[] {
  return short.split(' ').map((word) => {
    if (word === '|' || word === ':') return word;
    const column = emptyColumn();
    for (const note of word.split('+')) column.notes[STRINGS.indexOf(note[0])] = note.slice(1);
    return column;
  });
}
const tab = (short: string, changes: Partial<Tab> = {}): Tab => ({ ...newTab(68), columns: columns(short), ...changes });
const shown = (t: Tab, tuning: Tuning = 'std') => tabText(t, tuning).map((row) => row.text);
const above = (t: Tab, index: number, changes: Partial<{ text: string; chord: string; effect: string }>) => Object.assign(t.columns[index], changes);

test('a tab with text, chords and effects above the strings', () => {
  const t = tab('D5/7 G5h7 G7b9 | D7+A7+E5 D7+A7+E5');
  above(t, 0, { text: 'Riff', chord: 'Am' });
  above(t, 2, { effect: '~' });
  above(t, 4, { chord: 'F', effect: 'P.M.' });
  above(t, 5, { effect: 'P.M.' });
  expect(shown(t)).toEqual([
    '   Riff',
    '   Am            F',
    '           ~~~   P.M.',
    'e|-------------|-----|',
    'B|-------------|-----|',
    'G|-----5h7-7b9-|-----|',
    'D|-5/7---------|-7-7-|',
    'A|-------------|-7-7-|',
    'E|-------------|-5-5-|',
  ]);
});

test('rows without anything in them are left out above the strings', () => {
  expect(shown(tab('G5 G7'))).toEqual(['e|-----|', 'B|-----|', 'G|-5-7-|', 'D|-----|', 'A|-----|', 'E|-----|']);
});

test('the repeat sign and the count end the tab', () => {
  const ending = ['e|------|| x4', 'B|------||', 'G|-5-7-:||', 'D|-----:||', 'A|------||', 'E|------||'];
  expect(shown(tab('G5 G7', { repeat: 4 }))).toEqual(ending);
  expect(shown(tab('G5 G7 :', { repeat: 4 })), 'a typed sign is not doubled').toEqual(ending);
  expect(shown(tab('G5 G7 :'))[2]).toBe('G|-5-7-:||');
  expect(shown(tab('G5 : G7'))[2]).toBe('G|-5-:||-7-|');
});

test('an effect over several notes stretches from the first to the last', () => {
  const t = tab('G5 G7 G5h7 | G7');
  for (const i of [0, 1, 2, 4]) above(t, i, { effect: 'P.S.' });
  expect(shown(t)[0]).toBe('   P.S.--|   P.S.');
  for (const i of [0, 1, 2]) above(t, i, { effect: '~' });
  expect(shown(t)[0]).toBe('   ~~~~~~~   P.S.');
});

test('a long chord name makes room instead of touching the next one', () => {
  const t = tab('G5 G7 G5');
  above(t, 0, { chord: 'F#m7b5' });
  above(t, 1, { chord: 'Am' });
  expect(shown(t).slice(0, 4)).toEqual(['   F#m7b5 Am', 'e|------------|', 'B|------------|', 'G|-5------7-5-|']);
});

test('narrowing keeps every note in order on more rows', () => {
  const notes = Array.from({ length: 30 }, (_, i) => `G${i % 10}`).join(' ');
  const read = (width: number) => shown(tab(notes, { width })).filter((row) => row.startsWith('G|')).join('').replace(/\D/g, '');
  const rows = (width: number) => shown(tab(notes, { width })).filter((row) => row.startsWith('G|')).length;
  expect(read(36)).toBe(read(68));
  expect([rows(NO_LIMIT), rows(68), rows(36)]).toEqual([1, 1, 2]);
});

test('string names follow the tuning and stay aligned', () => {
  for (const tuning of Object.keys(TUNINGS) as Tuning[]) {
    const rows = shown(tab('G5 G7'), tuning);
    expect(rows.map((row) => row.split('|')[0].trim())).toEqual(TUNINGS[tuning].strings);
    expect(new Set(rows.map((row) => row.length)).size, tuning).toBe(1);
  }
});

test('whatever is in a tab, its strings line up and stay inside the chosen width', () => {
  const pieces = ['5', '12', '5h7', '7b9', '10/12', 'x', '', '7b9r7'];
  for (const width of [24, 40, 57, 68])
    for (const repeat of [1, 4, 12])
      for (const end of ['', ':'])
        for (let length = 1; length < 60; length++) {
          const cells: Cell[] = [];
          for (let i = 0; i < length; i++) {
            const column = emptyColumn();
            column.notes[i % 6] = pieces[i % pieces.length];
            if (i % 9 === 0) column.chord = 'Am7';
            if (i % 5 < 2) column.effect = 'P.M.';
            cells.push(column);
            if (i % 8 === 7) cells.push('|');
          }
          if (end) cells.push(':');
          const rows = tabText({ ...newTab(width), columns: cells, repeat }, 'std');
          const label = `width ${width}, count ${repeat}, ${length} notes ${end}`;
          expect(Math.max(...rows.map((row) => row.text.length)), label).toBeLessThanOrEqual(width);
          const strings = rows.filter((row) => row.lane === 'string').map((row) => row.text.replace(/ x\d+$/, '').length);
          for (let i = 0; i < strings.length; i += 6) expect(new Set(strings.slice(i, i + 6)).size, label).toBe(1);
        }
});
