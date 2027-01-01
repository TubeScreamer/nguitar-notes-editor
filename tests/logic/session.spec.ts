import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { readClip, writeClip, type Clip } from '../../src/core/clip';
import { asText, songItems } from '../../src/core/output';
import { readSession, writeSession } from '../../src/core/session';
import { line, newTab, type Line, type Song, type Tab } from '../../src/core/song';
import { NO_LIMIT, emptyColumn } from '../../src/core/tab';
import { enterKey } from '../../src/core/tab-edit';

const songText = (song: Song) => asText(songItems(song), song.tuning);

function fullSong(): Song {
  const tab = newTab(44);
  for (const key of '5h7|12|') enterKey(tab, key);
  Object.assign(tab.columns[0], { text: 'Riff', chord: 'Am', effect: 'P.S.' });
  tab.repeat = 4;
  return {
    tuning: 'dropd',
    blocks: [line('My "song" <b> ünï 🎸'), line('Intro', 'section'), tab, { ...line('Am  F', 'chords'), repeat: 4 }, { ...line('A'), fixed: true }, line('half a li'), { ...newTab(NO_LIMIT) }],
  };
}

test('a song is the same after writing and reading', () => {
  const song = fullSong();
  const read = readSession(writeSession(song))!;
  expect(writeSession(read)).toBe(writeSession(song));
  expect(read.tuning).toBe('dropd');
  expect(read.blocks.map((block) => block.type)).toEqual(['text', 'section', 'tab', 'chords', 'text', 'text', 'tab']);
  expect(read.blocks[2]).toMatchObject({ width: 44, repeat: 4, columns: [{ notes: ['', '', '5h7', '', '', ''], text: 'Riff', chord: 'Am', effect: 'P.S.' }, '|', { notes: ['', '', '12', '', '', ''] }, '|'] });
  expect(read.blocks[3]).toMatchObject({ text: 'Am  F', repeat: 4 });
  expect(read.blocks[4]).toMatchObject({ text: 'A', fixed: true });
  expect(read.blocks[6]).toMatchObject({ width: NO_LIMIT });
});

/** What a line or a tab written by an earlier version has become. */
const reopened = (block: object) => readSession(JSON.stringify({ app: 'guitar-notes', version: 1, tune: 'std', doc: [{ t: 'text', s: '' }, block] }))!.blocks[1];

test('the repeat sign of earlier versions becomes a count or a bar line', () => {
  const lines: [string, string, object][] = [
    ['chords', 'Am  F  :|| x4', { type: 'chords', text: 'Am  F', repeat: 4 }],
    ['text', 'Am  F  :||', { type: 'chords', text: 'Am  F', repeat: 2 }],
    ['chords', 'Am :|| C ||: G', { type: 'chords', text: 'Am  || C ||  G' }],
    ['chords', 'Am F x4', { type: 'chords', text: 'Am F x4' }],
    ['text', 'He said :|| once', { type: 'text', text: 'He said :|| once' }],
  ];
  for (const [t, s, expected] of lines) expect(reopened({ t, s }), s).toEqual(expected);
  const note = { n: ['', '', '5', '', '', ''], tx: '', ch: '', fx: '' };
  const tab = (rep: number, ...cols: unknown[]) => reopened({ t: 'tab', w: 68, rep, cols }) as Tab;
  expect(tab(1, note, ':')).toMatchObject({ repeat: 2, columns: [{}] });
  expect(tab(4, note, ':')).toMatchObject({ repeat: 4, columns: [{}] });
  expect(tab(1, note, ':', note)).toMatchObject({ repeat: 1, columns: [{}, '|', {}] });
  expect(tab(1, ':')).toMatchObject({ repeat: 2, columns: [emptyColumn()] });
});

test('a part repeated in an earlier version shows the new sign, and a title keeps its words', () => {
  const doc = ['Solo x2', 'Chorus x2', 'I said x2'].map((s) => ({ t: 'text', s }));
  const song = readSession(JSON.stringify({ app: 'guitar-notes', version: 1, tune: 'std', doc }))!;
  expect(song.blocks.map((block) => (block as Line).text)).toEqual(['Solo x2', 'Chorus *2', 'I said x2']);
});

test('earlier versions can read a repeated chord line, and one that is still empty', () => {
  const { doc } = JSON.parse(writeSession(fullSong()));
  expect(doc[3]).toEqual({ t: 'chords', s: 'Am  F  x4', rep: 4 });
  const empty = { ...line('', 'chords'), follows: true as const };
  expect(JSON.parse(writeSession({ tuning: 'std', blocks: [line('Title'), empty] })).doc[1]).toEqual({ t: 'text', s: '' });
});

test('files from the first version still open', () => {
  const song = readSession(readFileSync('tests/sessions/v1-rough.gnotes', 'utf8'))!;
  expect(songText(song)).toBe(readFileSync('tests/sessions/v1-rough.txt', 'utf8').trimEnd());
});

test('anything that is not a session is refused as a whole', () => {
  const good = JSON.parse(writeSession(fullSong()));
  const changed = (change: (data: any) => void) => {
    const data = structuredClone(good);
    change(data);
    return readSession(JSON.stringify(data));
  };
  expect(changed(() => {})).not.toBeNull();
  const wrong: Record<string, (data: any) => void> = {
    'a newer version': (d) => (d.version = 2),
    'another program': (d) => (d.app = 'other'),
    'an unknown tuning': (d) => (d.tune = 'constructor'),
    'no lines': (d) => (d.doc = []),
    'an unknown line type': (d) => (d.doc[1].t = 'x'),
    'an empty line entry': (d) => (d.doc[1] = null),
    'a number as text': (d) => (d.doc[1].s = 5),
    'five strings': (d) => d.doc[2].cols[0].n.pop(),
    'markup in a fret': (d) => (d.doc[2].cols[0].n[0] = '<img src=x onerror=alert(1)>'),
    'an unknown sign': (d) => (d.doc[2].cols[1] = '?'),
  };
  for (const [name, change] of Object.entries(wrong)) expect(changed(change), name).toBeNull();
  for (const text of ['', 'hello', '[]', 'null', '5']) expect(readSession(text), text).toBeNull();
});

test('widths and counts outside their limits are brought back inside', () => {
  const data = JSON.parse(writeSession(fullSong()));
  Object.assign(data.doc[2], { w: 9000, rep: 1000 });
  expect(readSession(JSON.stringify(data))!.blocks[2]).toMatchObject({ width: 400, repeat: 99 });
  Object.assign(data.doc[2], { w: 'x', rep: 1.5 });
  expect(readSession(JSON.stringify(data))!.blocks[2]).toMatchObject({ width: 68, repeat: 1 });
});

test('copied parts of a song survive the clipboard, and anything else is refused', () => {
  const song = fullSong();
  const clips: Clip[] = [
    { kind: 'lines', title: true, blocks: song.blocks.slice(0, 5) },
    { kind: 'box', width: 6, rows: [{ type: 'chords', text: 'Am  F' }, { type: 'text', text: 'words ' }] },
    { kind: 'cells', top: 0, bottom: 2, cells: (song.blocks[2] as Tab).columns.slice(0, 3) },
  ];
  for (const clip of clips) expect(writeClip(readClip(writeClip(clip))!)).toBe(writeClip(clip));
  expect(readClip(writeClip({ kind: 'cells', top: 0, bottom: 5, cells: [{ ...emptyColumn(), notes: ['<b>', '', '', '', '', ''] }] }))).toBeNull();
  for (const text of ['', '{}', 'null', '{"kind":"cells","top":-9,"bottom":5,"cells":[]}', '{"kind":"box","width":"1","rows":[]}', '{"kind":"lines","blocks":[{"t":"x"}]}'])
    expect(readClip(text), text).toBeNull();
});
