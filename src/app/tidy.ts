import { tidyLine } from '../core/song';
import { elementOf, repaint } from './sheet';
import { blocks, state } from './state';

/** Corrects every line, also the one being typed, without moving the cursor. */
export function tidyAll(): void {
  blocks().forEach((block, index) => {
    const element = elementOf(index);
    tidyLine(state.song, index);
    // spaces typed for the next chord stay under the cursor
    if (block.type !== 'tab' && element === document.activeElement) block.text = block.text.trimEnd() + (element as HTMLTextAreaElement).value.match(/\s*$/)![0];
    if (block.type === 'tab' || !(element instanceof HTMLTextAreaElement) || element.value === block.text) return;
    const atEnd = element.selectionStart >= element.value.length;
    const caret = atEnd ? block.text.length : element.selectionStart;
    element.value = block.text;
    element.setSelectionRange(caret, caret);
    repaint(index);
  });
}
