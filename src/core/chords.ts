/** Chord names as guitarists write them: a capital root, then the rest. */
const NAME = /^[A-G](#|b)?(maj|m|dim|aug|sus|add|\+|°)?(6\/9|\d{0,2})((maj|sus|add|b|#|no)\d{1,2})*(\/[A-G](#|b)?)?$/;
/** Fingerings, low string first: x3555x, or x-10-12-12-11-x above the ninth fret. */
const SHAPE = /^([xX\d]{6}|([xX]|\d{1,2})(-([xX]|\d{1,2})){5})$/;
/** What may stand between chords: bar lines and counts. */
const BETWEEN = /^(\|{1,2}|-|%|[x×*]\d{1,2}|N\.C\.|\(|\))$/;
const PARTS_OF_CHORD = /^([a-gA-G])([#b♯♭]?)((?:m|min)?6\/9|[^/]*)(?:\/([a-gA-G])([#b♯♭]?))?$/;

const accidental = (sign = '') => sign.replace('♯', '#').replace('♭', 'b');
const words = (text: string) => text.trim().split(/\s+/).filter(Boolean);
const isChord = (word: string) => NAME.test(word) || SHAPE.test(word);

/** The standard spelling of a typed chord, or the word unchanged when it is not a chord. */
export function correctChord(word: string): string {
  if (SHAPE.test(word)) return word.toLowerCase();
  if (BETWEEN.test(word)) return word.replace('×', 'x');
  const parts = word.match(PARTS_OF_CHORD);
  if (!parts) return word;
  const [, root, sign, rest, bass, bassSign] = parts;
  const quality = rest
    .replace(/^M(?=\d|$)/, 'maj')
    .toLowerCase()
    .replace(/^(minor|min|mi|-)/, 'm')
    .replace(/^(major|ma(?!j))/, 'maj')
    .replace(/^sus$/, 'sus4');
  const chord = root.toUpperCase() + accidental(sign) + quality + (bass ? `/${bass.toUpperCase()}${accidental(bassSign)}` : '');
  return NAME.test(chord) ? chord : word;
}

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const ROOT = /(^|\/)([A-G])([#b]?)/g;

/** Whether new names should be written with flats: only where the chords have flats and no sharps. */
export function prefersFlats(chords: string[]): boolean {
  const signs = chords.filter((chord) => NAME.test(chord)).flatMap((chord) => [...chord.matchAll(ROOT)].map((root) => root[3]));
  return signs.includes('b') && !signs.includes('#');
}

/** The frets a fingering uses. A chord name has none. */
export function shapeFrets(word: string): number[] {
  if (!SHAPE.test(word)) return [];
  return (word.includes('-') ? word.split('-') : [...word]).filter((fret) => /\d/.test(fret)).map(Number);
}

/** A chord some half steps higher, or lower when negative. Anything else stays as it is. */
export function transposeChord(word: string, steps: number, flats: boolean): string {
  if (SHAPE.test(word)) {
    const frets = (word.includes('-') ? word.split('-') : [...word]).map((fret) => (/\d/.test(fret) ? String(Number(fret) + steps) : fret));
    return frets.join(frets.some((fret) => fret.length > 1) ? '-' : '');
  }
  if (!NAME.test(word)) return word;
  return word.replace(ROOT, (_, before: string, letter: string, sign: string) => {
    const note = SHARP_NAMES.indexOf(letter) + (sign === '#' ? 1 : sign ? -1 : 0) + steps;
    return before + (flats ? FLAT_NAMES : SHARP_NAMES)[((note % 12) + 12) % 12];
  });
}

/** Corrects every chord on a line. Each keeps its column unless the one before needs the room. */
export function correctChordLine(text: string): string {
  let out = '';
  for (const word of text.matchAll(/\S+/g)) {
    const column = Math.max(word.index, out ? out.length + 1 : 0);
    out = out.padEnd(column) + correctChord(word[0]);
  }
  return out + text.match(/\s*$/)![0];
}

export function isChordLine(text: string): boolean {
  const all = words(text);
  return all.some(isChord) && all.every((word) => isChord(word) || BETWEEN.test(word));
}

export function notChords(text: string): string[] {
  return words(text).filter((word) => !isChord(correctChord(word)) && !BETWEEN.test(word));
}

/** Capital roots at once, and the full correction after a space. The line never changes length. */
export function correctWhileTyping(text: string, caret: number): string {
  const out = text.replace(/(^|[\s/])([a-g])/g, (_, before: string, letter: string) => before + letter.toUpperCase());
  if (text[caret - 1] !== ' ') return out;
  const typed = out.slice(0, caret - 1);
  const fixed = correctChordLine(typed);
  return fixed.length <= typed.length ? fixed.padEnd(typed.length) + out.slice(caret - 1) : out;
}

/** After an edit, widens or narrows the gap behind the caret so that later chords stay above their words. */
export function keepChordsInPlace(before: string, after: string, caret: number): string {
  const [, rest, gap, later] = after.slice(caret).match(/^(\S*)(\s*)([^]*)$/)!;
  if (!later) return after;
  const grown = after.length - before.length;
  return after.slice(0, caret) + rest + ' '.repeat(Math.max(1, gap.length - grown)) + later;
}

/** The Tab key on a chord line: on to the next stop, using up the gap that is there. */
export function jumpAhead(text: string, start: number, end: number): { text: string; caret: number } {
  const typed = correctChordLine(text.slice(0, start)).padEnd(start);
  const caret = Math.ceil((typed.length + 2) / 4) * 4;
  const after = text.slice(end);
  const gap = after.length - after.trimStart().length;
  const used = after.trim() ? Math.min(caret - start, Math.max(0, gap - 1)) : gap;
  return { text: typed.padEnd(caret) + after.slice(used), caret };
}
