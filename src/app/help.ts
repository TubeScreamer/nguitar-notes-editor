import { escapeHtml as esc } from '../core/output';
import type { Kind } from '../core/song';
import { $, forThisKeyboard } from './dom';
import { refit } from './sheet';

type Topic = Kind | 'selection';
interface Section {
  title: string;
  note?: string;
  keys: [key: string, meaning: string][];
}

const NOW: Record<Topic, Section> = {
  title: { title: 'Title', note: 'The first line is the song title.', keys: [['Enter', 'Next line']] },
  text: {
    title: 'Keys in text',
    keys: [['Tab', 'On an empty line: chords, tab, part'], ['am f c', 'Chord names alone become a chord line'], ['verse', 'Becomes a part heading'], ['tab Enter', 'Starts a tab'], ['Alt ↑', 'Put a chord above this word']],
  },
  chords: {
    title: 'Keys in chords',
    note: 'Type any way you like, such as am, d#, GSUS2 or x3555x. It is corrected for you.',
    keys: [['Tab', 'Jump ahead to the next chord'], ['Space', 'Move one step'], ['↓', 'Back to the words'], ['Enter', 'Next chord line. Type words there and it becomes text'], ['*4', 'Play the line 4 times, or use Repeat']],
  },
  section: { title: 'Keys in a part heading', keys: [['chorus 2', 'Becomes Chorus 2'], ['*2', 'Play the part 2 times, or use Repeat'], ['Enter', 'Next line']] },
  tab: {
    title: 'Keys in a tab',
    note: 'In the top right corner of the tab: the arrows transpose all of it by a half step, the other buttons copy, cut or delete it.',
    keys: [
      ['0-9', 'Frets. 5 then 7 gives two notes, 1 then 2 gives fret 12'], ['↑ ↓', 'Change string'], ['Space', 'Next note'], ['Tab', 'Leave a gap'], ['5h7 7b9 5/7', 'Type it in one go'],
      ['c t e', 'Write a chord, text or effect above this note, then Enter for the next note'], ['~', 'Vibrato above the note'], ['Repeat +', 'How many times to play the tab, such as *4'], ['i', 'Insert a gap here'], ['Enter', 'Leave the tab'],
    ],
  },
  selection: { title: 'Selected', keys: [['Ctrl/Cmd C', 'Copy'], ['Ctrl/Cmd X', 'Cut'], ['Backspace', 'Delete'], ['Shift ↑ ↓', 'Select more lines'], ['Esc', 'Cancel']] },
};

const ALWAYS: Section[] = [
  {
    title: 'Select and copy',
    keys: [
      ['Drag', 'Across lines or inside a tab, in any direction'], ['Shift ↑ ↓', 'Select whole lines, or strings in a tab'], ['Shift ← →', 'Select notes in a tab'], ['Double-click', 'Select one bar of a tab'],
      ['Ctrl/Cmd A', 'Select the whole song'], ['Ctrl/Cmd C, X, V', 'Copy, cut, paste'], ['Ctrl/Cmd Z', 'Undo'], ['Ctrl/Cmd Shift Z', 'Redo'],
    ],
  },
  { title: 'Sessions', keys: [['Ctrl/Cmd S', 'Save to the same file, or ask for a name the first time'], ['Ctrl/Cmd O', 'Load a session']] },
];

const sectionHtml = ({ title, note, keys }: Section) =>
  `<section><h2>${title}</h2>${note ? `<p>${note}</p>` : ''}<dl>${keys.map(([key, meaning]) => `<dt>${esc(forThisKeyboard(key))}</dt><dd>${esc(meaning)}</dd>`).join('')}</dl></section>`;

let shown: Topic | null = null;
export function paintHelp(topic: Topic): void {
  if (topic === shown) return;
  shown = topic;
  $('aside').innerHTML = [NOW[topic], ...ALWAYS].map(sectionHtml).join('');
}

const OPEN_KEY = 'nguitar-notes-help';
const WIDE_ENOUGH = 1180; // pixels; narrower, the panel covers part of the sheet

function setHelp(open: boolean): void {
  document.body.classList.toggle('help-open', open);
  $('#help-button').setAttribute('aria-pressed', String(open));
  refit();
}

export function toggleHelp(): void {
  const open = !document.body.classList.contains('help-open');
  setHelp(open);
  try {
    localStorage.setItem(OPEN_KEY, String(open));
  } catch {
    // the panel then opens as on the first visit
  }
}

export function setUpHelp(): void {
  let choice: string | null = null;
  try {
    choice = localStorage.getItem(OPEN_KEY);
  } catch {
    // same as no choice
  }
  setHelp(innerWidth >= WIDE_ENOUGH && choice !== 'false');
}
