import { expect, test } from '@playwright/test';
import { kindOf, line, newSong, newTab, repeatOf, setRepeat, tidyLine, type Song } from '../../src/core/song';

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

test('a repeat count is the sign and the number on a chord line, and the number on a part', () => {
  const s = song('Am  F', 'Chorus');
  setRepeat(s, 1, 4);
  setRepeat(s, 2, 2);
  expect([text(s, 1), text(s, 2)]).toEqual(['Am  F  :|| x4', 'Chorus x2']);
  expect(kindOf(s, 1)).toBe('chords');
  expect([repeatOf(s, 1), repeatOf(s, 2)]).toEqual([4, 2]);
  setRepeat(s, 1, 3);
  expect(text(s, 1)).toBe('Am  F  :|| x3');
  setRepeat(s, 1, 1);
  setRepeat(s, 2, 1);
  expect([text(s, 1), text(s, 2)]).toEqual(['Am  F', 'Chorus']);
});

test('a tab keeps its count between 1 and 99', () => {
  const s = song();
  s.blocks.push(newTab(68));
  setRepeat(s, 1, 0);
  expect(repeatOf(s, 1)).toBe(1);
  setRepeat(s, 1, 120);
  expect(repeatOf(s, 1)).toBe(99);
});
