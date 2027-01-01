import { tidyLine } from '../core/song';
import { elementOf, repaint } from './sheet';
import { blocks, state } from './state';

/** Corrects every line, also the one being typed, without moving the cursor. */
export function tidyAll(): void {
  blocks().forEach((block, index) => {
    tidyLine(state.song, index);
    const element = elementOf(index);
    if (block.type === 'tab' || !(element instanceof HTMLTextAreaElement) || element.value === block.text) return;
    const atEnd = element.selectionStart >= element.value.length;
    const caret = atEnd ? block.text.length : element.selectionStart;
    element.value = block.text;
    element.setSelectionRange(caret, caret);
    repaint(index);
  });
}
