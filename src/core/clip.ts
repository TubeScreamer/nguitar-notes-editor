import type { Item } from './output';
import { packBlock, packCell, parse, readAll, unpackBlock, unpackCell } from './session';
import { newTab, type Block } from './song';
import { NO_LIMIT } from './tab';
import { FIRST_ROW, LAST_ROW, type CopiedCells } from './tab-edit';

export interface BoxRow {
  type: 'text' | 'chords';
  text: string;
}

/** A copied part of a song. It travels on the clipboard, so it can be pasted into another song too. */
export type Clip =
  /** Whole lines. With `title`, the first one is the song title. */
  | { kind: 'lines'; title?: boolean; blocks: Block[] }
  /** A rectangle out of chord and word lines. */
  | { kind: 'box'; width: number; rows: BoxRow[] }
  | ({ kind: 'cells' } & CopiedCells);

export function writeClip(clip: Clip): string {
  if (clip.kind === 'lines') return JSON.stringify({ ...clip, blocks: clip.blocks.map(packBlock) });
  if (clip.kind === 'cells') return JSON.stringify({ ...clip, cells: clip.cells.map(packCell) });
  return JSON.stringify(clip);
}

const isRow = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= FIRST_ROW && (value as number) <= LAST_ROW;

function readBoxRow(value: unknown): BoxRow | null {
  const { type, text } = (value ?? {}) as BoxRow;
  return (type === 'text' || type === 'chords') && typeof text === 'string' ? { type, text } : null;
}

export function readClip(text: string): Clip | null {
  const data = parse(text) as Record<string, unknown> | null;
  if (data?.kind === 'lines') {
    const blocks = readAll(data.blocks, unpackBlock);
    return blocks && { kind: 'lines', ...(data.title === true && { title: true }), blocks };
  }
  if (data?.kind === 'box') {
    const rows = readAll(data.rows, readBoxRow);
    return rows && Number.isInteger(data.width) ? { kind: 'box', width: data.width as number, rows } : null;
  }
  if (data?.kind === 'cells') {
    const cells = readAll(data.cells, unpackCell);
    return cells && isRow(data.top) && isRow(data.bottom) ? { kind: 'cells', top: data.top, bottom: data.bottom, cells } : null;
  }
  return null;
}

export function clipItems(clip: Clip): Item[] {
  if (clip.kind === 'lines') return clip.blocks.map((block, i) => ({ kind: clip.title && i === 0 ? 'title' : block.type, block }));
  if (clip.kind === 'box') return clip.rows.map((row) => ({ kind: row.type, block: row }));
  return [{ kind: 'tab', block: { ...newTab(NO_LIMIT), columns: clip.cells } }];
}
