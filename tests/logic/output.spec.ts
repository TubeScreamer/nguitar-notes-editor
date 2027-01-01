import { expect, test } from '@playwright/test';
import { asHtml, asText, songItems } from '../../src/core/output';
import { exampleSong, line, newSong, type Song } from '../../src/core/song';

const songText = (song: Song) => asText(songItems(song), song.tuning);
const songHtml = (song: Song) => asHtml(songItems(song), song.tuning);

test('the example as plain text', () => {
  expect(songText(exampleSong())).toBe(`Example song

[Intro]
   Riff
   Am            F
           ~~~   P.M.|
e|-------------|-------| x4
B|-------------|-------|
G|-----5h7-7b9-|-------|
D|-5/7---------|-7-7-7-|
A|-------------|-7-7-7-|
E|-------------|-5-5-5-|

[Verse 1]
Am          F
Words go under the chords`);
});

test('the title and parts are headings, the rest uses a fixed-width font with spaces that stay', () => {
  const html = songHtml(exampleSong());
  expect(html.match(/<h1[^>]*>([^<]*)/)?.[1]).toBe('Example song');
  expect([...html.matchAll(/<h2[^>]*>([^<]*)/g)].map((match) => match[1])).toEqual(['Intro', 'Verse 1']);
  const chords = html.match(/<p style="([^"]*)">Am\u00a0{10}F<\/p>/);
  expect(chords?.[1]).toContain('Courier New');
  expect(chords?.[1]).toContain('font-weight:700');
  expect(html).not.toMatch(/ {2}/);
});

test('the count of a chord line is neither bold nor coloured', () => {
  const song: Song = { ...newSong(), blocks: [line('Title'), { ...line('Am  F', 'chords'), repeat: 4 }] };
  expect(songText(song)).toBe('Title\nAm  F  4 times');
  const [, outer, chords, behind] = songHtml(song).match(/<p style="([^"]*)"><span style="([^"]*)">Am\u00a0\u00a0F<\/span>([^<]*)<\/p>/)!;
  expect(chords).toContain('font-weight:700;color:#a3380f');
  expect(outer).not.toMatch(/700|color/);
  expect(behind).toBe('\u00a0\u00a04\u00a0times');
});

test('markup characters in words come out as text', () => {
  const song: Song = { ...newSong(), blocks: [line('A <b>title</b>'), line('1 < 2 & "so" on')] };
  expect(songHtml(song)).toContain('A &lt;b&gt;title&lt;/b&gt;');
  expect(songHtml(song)).toContain('1\u00a0&lt;\u00a02\u00a0&amp;\u00a0"so"\u00a0on');
});

test('empty lines inside the song stay, empty lines at the end go', () => {
  const song: Song = { ...newSong(), blocks: ['Title', 'one', '', 'two', '', ''].map((text) => line(text)) };
  expect(songText(song)).toBe('Title\none\n\ntwo');
});
