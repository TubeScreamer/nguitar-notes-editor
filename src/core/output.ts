import { kindOf, timesLabel, withTimes, type Block, type Kind, type Line, type Song, type Tab } from './song';
import { tabText } from './tab';
import type { Tuning } from './tunings';

/** Something to print: a block and what it is in its song. */
export interface Item {
  kind: Kind;
  block: Block;
}

const FIXED_WIDTH = "font-family:'Courier New',monospace;font-size:11pt;line-height:1.15;margin:0;";
const CHORD = 'font-weight:700;color:#a3380f;';
const TITLE = 'font-family:Arial;font-size:20pt;font-weight:700;margin:0 0 8pt';
const PART = 'font-family:Arial;font-size:14pt;font-weight:700;margin:10pt 0 4pt';

export const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Google Docs joins ordinary spaces; these it keeps. */
const keepSpaces = (text: string) => escapeHtml(text).replace(/ /g, '\u00a0');
const fixedLine = (html: string, style = '') => `<p style="${FIXED_WIDTH}${style}">${html || '<br>'}</p>`;

const chordsHtml = (text: string) => `<span style="${FIXED_WIDTH}${CHORD}">${keepSpaces(text)}</span>`;

function tabHtml(tab: Tab, tuning: Tuning): string {
  const paragraphs: string[][] = [[]];
  for (const row of tabText(tab, tuning)) {
    if (row.lane === 'gap') paragraphs.push([], []);
    else paragraphs.at(-1)!.push(row.lane === 'chord' ? chordsHtml(row.text) : keepSpaces(row.text));
  }
  return paragraphs.map((rows) => fixedLine(rows.join('<br>'))).join('');
}

/** Formatted for Google Docs: real headings, and a fixed-width font so that everything stays in line. */
export function asHtml(items: Item[], tuning: Tuning): string {
  const parts = items.map(({ kind, block }) => {
    if (block.type === 'tab') return tabHtml(block, tuning);
    if (kind === 'title') return `<h1 style="${TITLE}">${escapeHtml(block.text)}</h1>`;
    if (kind === 'section') return `<h2 style="${PART}">${escapeHtml(block.text)}</h2>`;
    const words = block.text.trimEnd();
    if (kind === 'chords' && timesLabel(block)) return fixedLine(chordsHtml(words) + keepSpaces(`  ${timesLabel(block)}`)); // the count is no chord
    return fixedLine(keepSpaces(words), kind === 'chords' ? CHORD : '');
  });
  return `<meta charset="utf-8">${parts.join('')}`;
}

export function asText(items: Item[], tuning: Tuning): string {
  const out: string[] = [];
  for (const { kind, block } of items) {
    if (block.type === 'tab') out.push(...tabText(block, tuning).map((row) => row.text));
    else if (kind === 'section') {
      if (out.at(-1)) out.push('');
      out.push(`[${block.text}]`);
    } else out.push(kind === 'chords' ? withTimes(block) : block.text.trimEnd());
  }
  return out.join('\n');
}

/** The whole song without the empty lines at its end. */
export function songItems(song: Song): Item[] {
  const items = song.blocks.map((block, i) => ({ kind: kindOf(song, i), block }));
  const isEmpty = (item: Item) => item.kind !== 'tab' && !(item.block as Line).text.trim();
  while (items.length > 1 && isEmpty(items.at(-1)!)) items.pop();
  return items;
}
