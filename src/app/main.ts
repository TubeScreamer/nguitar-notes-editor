import { exampleSong } from '../core/song';
import { writeSession } from '../core/session';
import { restore, session, startKeeping } from './autosave';
import { $, hasCommand, latinKey, toast } from './dom';
import { loadSession, saveSession } from './files';
import { setUpHeader } from './header';
import { setUpHelp } from './help';
import { markStarted, takeNotice } from './newer-page';
import { selectAll } from './selection';
import { END, fittingWidth, focusBlock, redo, refit, render, undo } from './sheet';
import { blocks, state } from './state';
import './styles.css';

const shortcuts: Record<string, () => void> = {
  a: selectAll,
  z: undo,
  'shift z': redo,
  y: redo,
  s: () => void saveSession(),
  'shift s': () => void saveSession(true),
  o: () => void loadSession(),
};

document.addEventListener('keydown', (event) => {
  const act = shortcuts[(event.shiftKey ? 'shift ' : '') + latinKey(event).toLowerCase()];
  if (!act || !hasCommand(event) || event.altKey) return;
  event.preventDefault();
  if (!$<HTMLDialogElement>('#ask').open) act();
});
addEventListener('resize', refit);

if (restore()) state.active = blocks().length - 1;
else {
  state.song = exampleSong(fittingWidth());
  session.songId = crypto.randomUUID();
  session.saved = writeSession(state.song); // the example is nothing to lose
}
startKeeping();
render();
setUpHeader();
setUpHelp();
focusBlock(state.active, { caret: END });
markStarted();
const notice = takeNotice();
if (notice) toast(notice);
