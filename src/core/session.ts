import { line, type Block, type LineType, type Song } from './song';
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
const MAX_REPEAT = 99;
const FRET = /^[\dxhpbr/\\]*$/;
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
  if (value === '|' || value === ':') return value;
  if (!isData(value)) return null;
  const { n: notes, tx: text, ch: chord, fx: effect } = value;
  if (!Array.isArray(notes) || notes.length !== 6 || !notes.every((note) => isText(note) && FRET.test(note))) return null;
  return isText(text) && isText(chord) && isText(effect) ? { notes: [...notes], text, chord, effect } : null;
}

export const packBlock = (block: Block) =>
  block.type === 'tab'
    ? { t: 'tab', cols: written(block).map(packCell), rep: block.repeat, w: block.width }
    : { t: block.type, s: block.text.trimEnd(), ...(block.fixed && { lock: true }) };

export function unpackBlock(value: unknown): Block | null {
  if (!isData(value)) return null;
  if (value.t === 'tab') {
    const columns = readAll(value.cols, unpackCell);
    if (!columns) return null;
    const width = value.w === NO_LIMIT ? NO_LIMIT : within(value.w, MIN_WIDTH, MAX_WIDTH, DOC_WIDTH);
    if (!columns.length) columns.push(emptyColumn());
    return { type: 'tab', columns, repeat: within(value.rep, 1, MAX_REPEAT, 1), width, cursor: { column: 0, row: 2, fresh: true }, anchor: null };
  }
  if (!isText(value.t) || !LINE_TYPES.includes(value.t) || !isText(value.s)) return null;
  return { ...line(value.s.replace(/[\r\n]+/g, ' '), value.t as LineType), ...(value.lock === true && { fixed: true }) };
}

export const writeSession = (song: Song) => JSON.stringify({ app: APP, version: VERSION, tune: song.tuning, doc: song.blocks.map(packBlock) });

/** The song in a session text, or null when it is not one. Nothing half-read ever opens. */
export function readSession(text: string): Song | null {
  const data = parse(text);
  if (!isData(data) || data.app !== APP || data.version !== VERSION) return null;
  if (!isText(data.tune) || !Object.hasOwn(TUNINGS, data.tune)) return null;
  const blocks = readAll(data.doc, unpackBlock);
  return blocks?.length ? { tuning: data.tune as Tuning, blocks } : null;
}

export function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
