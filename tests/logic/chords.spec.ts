import { expect, test } from '@playwright/test';
import { correctChord, correctChordLine, correctWhileTyping, isChordLine, jumpAhead, keepChordsInPlace, notChords } from '../../src/core/chords';
import { correctPart, isPart } from '../../src/core/parts';

const corrected: [typed: string, chord: string][] = [
  ['am', 'Am'], ['d#', 'D#'], ['gSUS2', 'Gsus2'], ['dmaj7', 'Dmaj7'], ['cM7', 'Cmaj7'], ['emin7', 'Em7'], ['a-7', 'Am7'],
  ['bb', 'Bb'], ['csus', 'Csus4'], ['f♯', 'F#'], ['f#m7b5/c#', 'F#m7b5/C#'], ['g/b', 'G/B'], ['e5', 'E5'], ['c6/9', 'C6/9'],
  ['X3555X', 'x3555x'], ['x-10-12-12-11-x', 'x-10-12-12-11-x'],
];
for (const [typed, chord] of corrected)
  test(`${typed} is corrected to ${chord}`, () => {
    expect(correctChord(typed)).toBe(chord);
    expect(isChordLine(chord)).toBe(true);
  });

for (const word of ['bad', 'add', 'face', 'dad', 'edge', 'hello', '3555', 'big'])
  test(`${word} is not a chord and stays as typed`, () => {
    expect(correctChord(word)).toBe(word);
    expect(isChordLine(word)).toBe(false);
  });

test('bar lines and counts are allowed between chords but are no chord line alone', () => {
  for (const line of ['Am F x4', 'Am F *4', '| Am | F |', 'Am % F', 'C  || G']) expect(isChordLine(line), line).toBe(true);
  for (const line of ['| *4', '| |', '', 'Am F :||']) expect(isChordLine(line), line).toBe(false);
});

test('correcting a line keeps later chords in their columns when there is room', () => {
  expect(correctChordLine('cM7     f    g')).toBe('Cmaj7   F    G');
  expect(correctChordLine('cM7 f')).toBe('Cmaj7 F');
});

test('words that are not chords are listed', () => {
  expect(notChords('Am Fxx G hey |')).toEqual(['Fxx', 'hey']);
});

test('capitals appear while typing, the rest when the chord is finished', () => {
  expect(correctWhileTyping('am', 2)).toBe('Am');
  expect(correctWhileTyping('gSUS2 ', 6)).toBe('Gsus2 ');
  expect(correctWhileTyping('am/g', 4)).toBe('Am/G');
});

test('editing one chord leaves the chords after it where they are', () => {
  // [before, after the edit, caret] -> text on the line
  expect(keepChordsInPlace('Am      F   C', 'Am   G   F   C', 6)).toBe('Am   G  F   C'); // typed G in the gap
  expect(keepChordsInPlace('Am   G  F', 'Am   Gm  F', 7)).toBe('Am   Gm F'); // made a chord longer
  expect(keepChordsInPlace('Am   Gm F', 'Am   G F', 6)).toBe('Am   G  F'); // made it shorter
  expect(keepChordsInPlace('Am F', 'Amaj F', 4)).toBe('Amaj F'); // no room: one space is kept
  expect(keepChordsInPlace('Am   F  C', 'Am  F  C', 4)).toBe('Am  F   C'); // pulled F closer, C stays
  expect(keepChordsInPlace('Am', 'Am7', 3)).toBe('Am7'); // nothing after it
});

test('the Tab key jumps ahead and does not push later chords away when there is room', () => {
  expect(jumpAhead('am', 2, 2)).toEqual({ text: 'Am  ', caret: 4 });
  expect(jumpAhead('Am          F', 2, 2)).toEqual({ text: 'Am          F', caret: 4 });
  expect(jumpAhead('cM7', 3, 3)).toEqual({ text: 'Cmaj7   ', caret: 8 });
});

test('part names become headings', () => {
  const headings = { 'verse 2': 'Verse 2', 'pre chorus': 'Pre-Chorus', 'CHORUS x2': 'Chorus *2', 'chorus 3 *2': 'Chorus 3 *2', 'solo:': 'Solo', 'intro  X 4': 'Intro *4' };
  for (const [typed, heading] of Object.entries(headings)) {
    expect(isPart(typed), typed).toBe(true);
    expect(correctPart(typed)).toBe(heading);
  }
  for (const line of ['verses I wrote', 'chorus of angels', 'solo is hard']) expect(isPart(line), line).toBe(false);
});
