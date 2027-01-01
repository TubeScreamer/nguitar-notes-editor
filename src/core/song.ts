import { correctChordLine, isChordLine, notChords } from './chords';
import { correctPart, isPart } from './parts';
import { DOC_WIDTH, emptyColumn, type Cell, type Column } from './tab';
import type { Tuning } from './tunings';

export type LineType = 'text' | 'chords' | 'section';
/** What a block is on the page. A line's stored type can be overruled by its place or its words. */
export type Kind = LineType | 'title' | 'tab';

export interface Line {
  type: LineType;
  text: string;
  /** Set by hand to plain text: never turned into chords or a heading. */
  fixed?: boolean;
  /** How often a chord line is played, when more than once. Only lines of the type chords have it. */
  repeat?: number;
  /** Begun with Enter after a chord line, and not yet known to hold chords too. */
  follows?: true;
}

/** Rows of a tab: -3 text, -2 chord, -1 effect, then 0 to 5 for the strings from thin to thick. */
export interface Place {
  column: number;
  row: number;
}

export interface Cursor extends Place {
  /** Just arrived here: the next digit replaces what is there instead of joining it. */
  fresh: boolean;
  /** The string played last, to come back to from a row above the strings. */
  string: number;
}
export const newCursor = (): Cursor => ({ column: 0, row: 2, fresh: true, string: 2 });

export interface Tab {
  type: 'tab';
  columns: Cell[];
  repeat: number;
  /** In characters; NO_LIMIT for one long line. */
  width: number;
  cursor: Cursor;
  /** The other end of a selection inside the tab. */
  anchor: Place | null;
}

export type Block = Line | Tab;

export interface Song {
  tuning: Tuning;
  blocks: Block[];
}

export const MAX_REPEAT = 99;
/** In a part heading x2 counts too. Among chords x belongs to shapes: x3 may be the beginning of x32010. */
const COUNT = { section: /\s+[x×*](\d+)\s*$/, chords: /\s+\*(\d+)\s*$/ };

export const line = (text = '', type: LineType = 'text'): Line => ({ type, text });
export const newSong = (tuning: Tuning = 'std'): Song => ({ tuning, blocks: [line()] });
export const newTab = (width: number): Tab => ({
  type: 'tab', columns: [emptyColumn()], repeat: 1, width, cursor: newCursor(), anchor: null,
});

export function kindOf(song: Song, index: number): Kind {
  const block = song.blocks[index];
  if (block.type === 'tab') return 'tab';
  if (index === 0) return 'title';
  if (block.type !== 'text' || block.fixed) return block.type;
  return isPart(block.text) ? 'section' : isChordLine(block.text) ? 'chords' : 'text';
}

/** What stands behind the chords of a repeated line. */
export const timesLabel = ({ text, repeat }: Line) => (repeat && text.trim() ? `*${repeat}` : '');
/** A chord line as it is read: the chords, and how often they are played. */
export const withTimes = (block: Line) => block.text.trimEnd() + (timesLabel(block) && `  ${timesLabel(block)}`);

/** "Am F  *4", typed or back from a Google Doc, is a chord line with a count. Version 1.1 wrote "4 times". */
function takeTimes(block: Line): void {
  const text = block.text.replace(/(\d+) times\s*$/, '*$1');
  const count = Number(text.match(COUNT.chords)?.[1]);
  const chords = text.replace(COUNT.chords, '');
  if (count > 1 && count <= MAX_REPEAT && isChordLine(correctChordLine(chords))) Object.assign(block, { type: 'chords', text: chords, repeat: count });
}

const MAY_BEGIN_CHORD = /^[a-gnx\d|(%*-]/i;

/**
 * Decides by its first word whether a line after a chord line holds chords or words. "A" can begin either.
 * While that word is still being typed, it is only known to be no chord when no chord begins like it.
 */
export function decideFollowing(block: Line, text: string, isTyping = false): void {
  if (!block.follows) return;
  const all = text.trim().split(/\s+/);
  const at = all.findIndex((word) => word && !/^a$/i.test(word));
  const first = all[at];
  const isFinished = !isTyping || at < all.length - 1 || /\s$/.test(text);
  if (!first || (!isFinished && MAY_BEGIN_CHORD.test(first))) return;
  delete block.follows;
  if (notChords(first).length) block.type = 'text';
}

/** Corrects a line once the owner has left it. */
export function tidyLine(song: Song, index: number): void {
  const block = song.blocks[index];
  if (!block || block.type === 'tab') return;
  decideFollowing(block, block.text);
  if (block.text.trim()) delete block.follows;
  else delete block.repeat;
  if (index > 0 && block.type !== 'section' && !block.fixed) takeTimes(block);
  const kind = kindOf(song, index);
  if (kind === 'chords') block.text = correctChordLine(block.text.trimEnd());
  else if (kind === 'section') block.text = correctPart(block.text);
  else if (kind === 'text' && !block.fixed && block.text.trim().length > 1) {
    const corrected = correctChordLine(block.text.trimEnd()); // "am f" is only a chord line once corrected
    if (isChordLine(corrected)) block.text = corrected;
  }
}

export function repeatOf(song: Song, index: number): number {
  const block = song.blocks[index];
  if (block.type === 'tab') return block.repeat;
  const typed = block.text.match(COUNT[kindOf(song, index) === 'section' ? 'section' : 'chords'])?.[1];
  return Number(typed ?? block.repeat ?? 1);
}

export function setRepeat(song: Song, index: number, wanted: number): void {
  const block = song.blocks[index];
  const count = Math.max(1, Math.min(MAX_REPEAT, wanted));
  if (block.type === 'tab') block.repeat = count;
  else if (kindOf(song, index) === 'chords') {
    Object.assign(block, { type: 'chords', text: block.text.replace(COUNT.chords, '') }); // it stays one, whatever is typed next
    delete block.follows;
    if (count > 1) block.repeat = count;
    else delete block.repeat;
  } else block.text = block.text.replace(COUNT.section, '').trimEnd() + (count > 1 ? ` *${count}` : '');
}

/** A short song that shows every kind of line. */
export function exampleSong(width = DOC_WIDTH): Song {
  const column = (notes: Record<number, string>, above: Partial<Column> = {}): Column => ({ ...emptyColumn(), ...above, notes: Array.from({ length: 6 }, (_, string) => notes[string] ?? '') });
  const powerChord = { 3: '7', 4: '7', 5: '5' };
  const riff = newTab(width);
  riff.columns = [
    column({ 3: '5/7' }, { text: 'Riff', chord: 'Am' }), column({ 2: '5h7' }), column({ 2: '7b9' }, { effect: '~' }), '|',
    column(powerChord, { chord: 'F', effect: 'P.M.' }), column(powerChord, { effect: 'P.M.' }), column(powerChord, { effect: 'P.M.' }),
  ];
  riff.repeat = 4;
  return {
    tuning: 'std',
    blocks: [line('Example song'), line('Intro', 'section'), riff, line('Verse 1', 'section'), line('Am          F', 'chords'), line('Words go under the chords'), line()],
  };
}
