import { expect, test } from '@playwright/test';
import { decideFollowing, kindOf, line, newSong, newTab, repeatOf, setRepeat, tidyLine, withTimes, type Line, type Song } from '../../src/core/song';

const song = (...texts: string[]): Song => ({ ...newSong(), blocks: [line('Title'), ...texts.map((text) => line(text))] });
const text = (s: Song, i: number) => { const block = s.blocks[i]; return block.type === 'tab' ? '' : block.text; };

test('the first line is the title whatever it says', () => {
  const s = song();
  s.blocks[0] = line('Am');
  tidyLine(s, 0);
  expect(kindOf(s, 0)).toBe('title');
  expect(text(s, 0)).toBe('Am');
});

test('chord names alone become a chord line', () => {
  const s = song('am f c g');
  tidyLine(s, 1);
  expect(text(s, 1)).toBe('Am F C G');
  expect(kindOf(s, 1)).toBe('chords');
});

for (const words of ['A man walks in', 'Be good to me', 'a', 'Dad and a cab', 'Ending on a G', 'Face the edge', 'I am'])
  test(`"${words}" stays a line of words`, () => {
    const s = song(words);
    tidyLine(s, 1);
    expect(kindOf(s, 1)).toBe('text');
    expect(text(s, 1)).toBe(words);
  });

test('a part name becomes a heading', () => {
  const s = song('verse 2');
  tidyLine(s, 1);
  expect(kindOf(s, 1)).toBe('section');
  expect(text(s, 1)).toBe('Verse 2');
});

test('a type set by hand stays', () => {
  const s = song('A', 'my own part');
  s.blocks[1] = { ...line('A'), fixed: true };
  s.blocks[2] = line('my own part', 'section');
  tidyLine(s, 1);
  tidyLine(s, 2);
  expect(kindOf(s, 1)).toBe('text');
  expect(kindOf(s, 2)).toBe('section');
  expect(text(s, 2)).toBe('my own part');
});

test('a count stands apart from the chords of a line, and in the words of a part', () => {
  const s = song('Am  F', 'Chorus');
  setRepeat(s, 1, 4);
  setRepeat(s, 2, 2);
  expect([text(s, 1), text(s, 2)]).toEqual(['Am  F', 'Chorus *2']);
  expect([repeatOf(s, 1), repeatOf(s, 2)]).toEqual([4, 2]);
  expect(withTimes(s.blocks[1] as Line)).toBe('Am  F  *4');
  setRepeat(s, 1, 1);
  setRepeat(s, 2, 1);
  expect([text(s, 1), text(s, 2)]).toEqual(['Am  F', 'Chorus']);
  expect(withTimes(s.blocks[1] as Line)).toBe('Am  F');
});

test('a shape that begins like a count is never taken for one', () => {
  const s = song('Am  x32');
  expect(repeatOf(s, 1)).toBe(1);
  setRepeat(s, 1, 2);
  expect(text(s, 1)).toBe('Am  x32');
  s.blocks[1] = { ...(s.blocks[1] as Line), text: 'Am  x32010' };
  tidyLine(s, 1);
  expect(withTimes(s.blocks[1] as Line)).toBe('Am  x32010  *2');
});

test('a repeated line pasted back from a document is a chord line with its count again', () => {
  const s = song('Am\u00a0 F\u00a0 *4', 'am f *3', 'Am  F  4 times', 'I called 4 times', 'say it *2');
  for (const i of [1, 2, 3, 4, 5]) tidyLine(s, i);
  expect(s.blocks[1]).toMatchObject({ type: 'chords', repeat: 4 });
  expect(s.blocks[2]).toEqual({ type: 'chords', text: 'Am F', repeat: 3 });
  expect(s.blocks[3], 'as version 1.1 wrote it').toEqual({ type: 'chords', text: 'Am  F', repeat: 4 });
  expect([kindOf(s, 4), kindOf(s, 5)]).toEqual(['text', 'text']);
  expect([text(s, 4), text(s, 5)]).toEqual(['I called 4 times', 'say it *2']);
});

test('the button goes on from a count that was typed', () => {
  const s = song('Am F *4');
  expect(repeatOf(s, 1)).toBe(4);
  setRepeat(s, 1, 5);
  expect(withTimes(s.blocks[1] as Line)).toBe('Am F  *5');
});

test('the first word decides whether the line after a chord line holds chords or words', () => {
  const typed: [text: string, type: string, decided: boolean][] = [
    ['', 'chords', false], ['am ', 'chords', true], ['x244xx ', 'chords', true], ['| ', 'chords', true],
    ['words ', 'text', true], ['verse ', 'text', true], ['\u05e9\u05dc\u05d5\u05dd ', 'text', true],
    ['a ', 'chords', false], ['a girl ', 'text', true], ['a d ', 'chords', true], ['am fxx ', 'chords', true],
    ['w', 'text', true], ['\u05e9', 'text', true], ['g', 'chords', false], ['goo', 'chords', false], ['x2', 'chords', false], ['a m', 'text', true],
  ];
  for (const [text, type, decided] of typed) {
    const block: Line = { ...line(text, 'chords'), follows: true };
    decideFollowing(block, text, true);
    expect([block.type, !block.follows], text).toEqual([type, decided]);
  }
});

test('the count goes when all chords are gone', () => {
  const s = song('Am');
  setRepeat(s, 1, 4);
  Object.assign(s.blocks[1], { text: '' });
  tidyLine(s, 1);
  expect(repeatOf(s, 1)).toBe(1);
});

test('a tab keeps its count between 1 and 99', () => {
  const s = song();
  s.blocks.push(newTab(68));
  setRepeat(s, 1, 0);
  expect(repeatOf(s, 1)).toBe(1);
  setRepeat(s, 1, 120);
  expect(repeatOf(s, 1)).toBe(99);
});
