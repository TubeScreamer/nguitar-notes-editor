import { isChordLine } from './chords';
import { MAX_REPEAT, kindOf, line, newCursor, type Block, type Line, type LineType, type Song } from './song';
import { DOC_WIDTH, NO_LIMIT, emptyColumn, isSign, written, type Cell } from './tab';
import { TUNINGS, type Tuning } from './tunings';

/*
 * The session format. Files in it exist, so it only ever grows: a change that an older reader would
 * misread gets a new version number, and every older version stays readable here.
 */
const APP = 'guitar-notes';
const VERSION = 1;

export const MIN_WIDTH = 24;
export const MAX_WIDTH = 400;
const FRET = /^[\dxhpbr/\\]*$/;
/** Before version 1.1 of the editor a repeat was written with the sign :|| */
const SIGN = ':';
const LINE_TYPES: readonly string[] = ['text', 'chords', 'section'] satisfies LineType[];

type Data = Record<string, unknown>;
const isData = (value: unknown): value is Data => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string';
const within = (value: unknown, low: number, high: number, otherwise: number) =>
  Number.isInteger(value) ? Math.max(low, Math.min(high, value as number)) : otherwise;

/** Reads every entry, or nothing at all when one of them is wrong. */
export function readAll<T>(values: unknown, read: (value: unknown) => T | null): T[] | null {
  if (!Array.isArray(values)) return null;
  const all = values.map(read);
  return all.includes(null) ? null : (all as T[]);
}

export const packCell = (cell: Cell) => (isSign(cell) ? cell : { n: cell.notes, tx: cell.text, ch: cell.chord, fx: cell.effect });

export function unpackCell(value: unknown): Cell | null {
  if (value === '|' || value === SIGN) return '|';
  if (!isData(value)) return null;
  const { n: notes, tx: text, ch: chord, fx: effect } = value;
  if (!Array.isArray(notes) || notes.length !== 6 || !notes.every((note) => isText(note) && FRET.test(note))) return null;
  return isText(text) && isText(chord) && isText(effect) ? { notes: [...notes], text, chord, effect } : null;
}

export function packBlock(block: Block) {
  if (block.type === 'tab') return { t: 'tab', cols: written(block).map(packCell), rep: block.repeat, w: block.width };
  const text = block.text.trimEnd();
  const repeat = text && block.repeat;
  // also behind the chords and with an x, because that is how versions 1.0 and 1.1 of the editor read it
  return { t: block.follows ? 'text' : block.type, s: text + (repeat ? `  x${repeat}` : ''), ...(repeat && { rep: repeat }), ...(block.fixed && { lock: true }) };
}

export function unpackBlock(value: unknown): Block | null {
  if (!isData(value)) return null;
  if (value.t === 'tab') {
    const endsWithSign = Array.isArray(value.cols) && value.cols.at(-1) === SIGN;
    const columns = readAll(endsWithSign ? (value.cols as unknown[]).slice(0, -1) : value.cols, unpackCell);
    if (!columns) return null;
    const repeat = within(value.rep, 1, MAX_REPEAT, 1);
    const width = value.w === NO_LIMIT ? NO_LIMIT : within(value.w, MIN_WIDTH, MAX_WIDTH, DOC_WIDTH);
    if (!columns.length) columns.push(emptyColumn());
    return { type: 'tab', columns, repeat: endsWithSign ? Math.max(2, repeat) : repeat, width, cursor: newCursor(), anchor: null };
  }
  if (!isText(value.t) || !LINE_TYPES.includes(value.t) || !isText(value.s)) return null;
  const read = line(value.s.replace(/[\r\n]+/g, ' '), value.t as LineType);
  if (value.lock === true) return { ...read, fixed: true };
  const repeat = within(value.rep, 1, MAX_REPEAT, 1);
  return repeat > 1 && read.type === 'chords' ? { ...read, text: read.text.replace(/\s+x\d+$/, ''), repeat } : withoutSign(read);
}

/** A chord line from before version 1.1: the sign at its end becomes the count, and one between chords a bar line. */
function withoutSign(read: Line): Line {
  if (read.type === 'section' || !read.text.includes(SIGN)) return read;
  const [, before, count] = read.text.match(/^(.*?)\s*:\|{1,2}(?:\s+[x×](\d+))?\s*$/) ?? [];
  const text = (before ?? read.text).replace(/(?<!\S)(\|{1,2}:|:\|{0,2})(?!\S)/g, (sign) => sign.replace(SIGN, ' ')).trimEnd();
  if (read.type !== 'chords' && !isChordLine(text)) return read;
  return before === undefined ? { ...read, text } : { type: 'chords', text, repeat: within(Number(count ?? 2), 2, MAX_REPEAT, 2) };
}

export const writeSession = (song: Song) => JSON.stringify({ app: APP, version: VERSION, tune: song.tuning, doc: song.blocks.map(packBlock) });

/** The song in a session text, or null when it is not one. Nothing half-read ever opens. */
export function readSession(text: string): Song | null {
  const data = parse(text);
  if (!isData(data) || data.app !== APP || data.version !== VERSION) return null;
  if (!isText(data.tune) || !Object.hasOwn(TUNINGS, data.tune)) return null;
  const blocks = readAll(data.doc, unpackBlock);
  if (!blocks?.length) return null;
  const song = { tuning: data.tune as Tuning, blocks };
  blocks.forEach((block, index) => {
    // before version 1.2 a part was repeated with x2
    if (block.type !== 'tab' && kindOf(song, index) === 'section') block.text = block.text.replace(/\s+[x×]\s*(\d+)\s*$/, ' *$1');
  });
  return song;
}

export function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
