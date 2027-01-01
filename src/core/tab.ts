import type { Tab } from './song';
import { stringNames, type Tuning } from './tunings';

/** One moment in a tab: a note on any of the six strings, and what stands above it. */
export interface Column {
  notes: string[];
  text: string;
  chord: string;
  effect: string;
}
/** A bar line, or the repeat sign :|| */
export type Sign = '|' | ':';
export type Cell = Column | Sign;

export const LANES = ['text', 'chord', 'effect'] as const;
export type Lane = (typeof LANES)[number];

export const NO_LIMIT = 0;
/** Characters of Courier New 11 on an upright Google Docs page. */
export const DOC_WIDTH = 68;
/** Effects that last: over several notes they are drawn as one line. */
const LASTING = new Set(['~', 'P.M.', 'P.S.', 'let ring']);

export const emptyColumn = (): Column => ({ notes: ['', '', '', '', '', ''], text: '', chord: '', effect: '' });
export const isSign = (cell: Cell): cell is Sign => typeof cell === 'string';
export const hasNotes = (cell: Cell) => !isSign(cell) && cell.notes.some(Boolean);
export const isBlank = (cell: Cell) => !isSign(cell) && !hasNotes(cell) && !cell.text && !cell.chord && !cell.effect;

/** A sign as it looks on one string. The two middle strings carry the dots of the repeat sign. */
export const signOn = (sign: Sign, string: number) => (sign === '|' ? '|' : string === 2 || string === 3 ? ':||' : '-||');

/** The columns without the empty ones at the end. */
export function written(tab: Tab): Cell[] {
  let end = tab.columns.length;
  while (end && isBlank(tab.columns[end - 1])) end--;
  return tab.columns.slice(0, end);
}

export const endsWithSign = (tab: Tab) => written(tab).at(-1) === ':';
/** The columns to print: a repeat sign at the end is drawn as the end of the tab. */
export const printed = (tab: Tab) => (endsWithSign(tab) ? written(tab).slice(0, -1) : written(tab));
export const endOn = (tab: Tab, string: number) => signOn(tab.repeat > 1 || endsWithSign(tab) ? ':' : '|', string);
export const countLabel = (tab: Tab) => (tab.repeat > 1 ? ` x${tab.repeat}` : '');

/** Characters a row may use for columns, so that the end of the tab and its count still fit. */
export function room(tab: Tab): number {
  return tab.width === NO_LIMIT ? Infinity : tab.width - endOn(tab, 0).length - countLabel(tab).length;
}

export interface RowItem {
  index: number;
  x: number;
  width: number;
}
export interface Row {
  items: RowItem[];
  length: number;
}

export const noteWidth = (cell: Cell) => (isSign(cell) ? signOn(cell, 0).length : Math.max(1, ...cell.notes.map((note) => note.length)));
const sameLastingEffect = (a: Cell | undefined, b: Column) => !!a && !isSign(a) && a.effect === b.effect && LASTING.has(b.effect);

/** Places columns on rows. A column is widened when a name above it needs the room, so nothing overlaps. */
export function layout(cells: Cell[], limit: number, tuning: Tuning): Row[] {
  const start = stringNames(tuning)[0].length + 2; // the name, "|" and "-"
  const rows: Row[] = [];
  let row!: Row;
  let used!: Record<Lane, number>;
  const newRow = () => {
    row = { items: [], length: start };
    used = { text: -1, chord: -1, effect: -1 };
    rows.push(row);
  };
  newRow();
  cells.forEach((cell, index) => {
    let before = row.items.at(-1);
    let missing = 0;
    const width = noteWidth(cell) + 1;
    let reach = width; // a name above the last column of a row may not stick out either
    if (!isSign(cell))
      for (const lane of LANES) {
        const joins = lane === 'effect' && before && sameLastingEffect(cells[before.index], cell);
        if (!cell[lane] || joins) continue;
        missing = Math.max(missing, used[lane] + 1 - row.length);
        reach = Math.max(reach, cell[lane].length);
      }
    if (before && row.length + missing + reach > limit) {
      newRow();
      before = undefined;
      missing = 0;
    }
    if (before && missing) {
      before.width += missing;
      row.length += missing;
    }
    row.items.push({ index, x: row.length, width });
    if (!isSign(cell)) for (const lane of LANES) if (cell[lane]) used[lane] = row.length + cell[lane].length;
    row.length += width;
  });
  return rows;
}

/** What stands above one row of strings, as one line of text. */
export function laneText(row: Row, cells: Cell[], lane: Lane): string {
  const out: string[] = [];
  const write = (x: number, text: string) => [...text].forEach((character, i) => (out[x + i] = character));
  const valueAt = (item: RowItem | undefined) => {
    const cell = item && cells[item.index];
    return cell && !isSign(cell) ? cell[lane] : '';
  };
  for (let i = 0; i < row.items.length; i++) {
    const item = row.items[i];
    const value = valueAt(item);
    if (!value) continue;
    if (lane !== 'effect' || !LASTING.has(value)) {
      write(item.x, value);
      continue;
    }
    const first = i;
    while (valueAt(row.items[i + 1]) === value) i++;
    const last = row.items[i];
    const span = last.x + last.width - 1 - item.x;
    if (value === '~') write(item.x, '~'.repeat(Math.max(1, span)));
    else write(item.x, i > first && span > value.length ? `${value}${'-'.repeat(span - value.length - 1)}|` : value);
  }
  return Array.from(out, (character) => character ?? ' ').join('');
}

export interface TextRow {
  lane: Lane | 'string' | 'gap';
  text: string;
}

/** The tab as plain lines of text, ready to print. */
export function tabText(tab: Tab, tuning: Tuning): TextRow[] {
  const cells = printed(tab);
  const rows = layout(cells, room(tab), tuning);
  return rows.flatMap((row, r): TextRow[] => {
    const isLast = r === rows.length - 1;
    const lanes = LANES.map((lane) => ({ lane, text: laneText(row, cells, lane).trimEnd() })).filter((above) => above.text);
    const strings = stringNames(tuning).map((name, string) => {
      const notes = row.items.map(({ index, width }) => {
        const cell = cells[index];
        return (isSign(cell) ? signOn(cell, string) : cell.notes[string]).padEnd(width, '-');
      });
      const end = isLast ? endOn(tab, string) + (string === 0 ? countLabel(tab) : '') : '|';
      return { lane: 'string' as const, text: `${name}|-${notes.join('')}${end}` };
    });
    return [...(r ? [{ lane: 'gap' as const, text: '' }] : []), ...lanes, ...strings];
  });
}
