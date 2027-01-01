import { exampleSong } from '../core/song';
import { writeSession } from '../core/session';
import { restore, session, startKeeping } from './autosave';
import { $, hasCommand } from './dom';
import { loadSession, saveSession } from './files';
import { setUpHeader } from './header';
import { setUpHelp } from './help';
import { selectAll } from './selection';
import { END, fittingWidth, focusBlock, refit, render, undo } from './sheet';
import { blocks, state } from './state';
import './styles.css';

const shortcuts: Record<string, (shift: boolean) => void> = {
  a: selectAll,
  z: undo,
  s: (shift) => void saveSession(shift),
  o: () => void loadSession(),
};

document.addEventListener('keydown', (event) => {
  const act = shortcuts[event.key.toLowerCase()];
  if (!act || !hasCommand(event) || event.altKey || (event.shiftKey && event.key.toLowerCase() !== 's')) return;
  event.preventDefault();
  if (!$<HTMLDialogElement>('#ask').open) act(event.shiftKey);
});
addEventListener('resize', refit);

if (restore()) state.active = blocks().length - 1;
else {
  state.song = exampleSong(fittingWidth());
  session.saved = writeSession(state.song); // the example is nothing to lose
}
startKeeping();
render();
setUpHeader();
setUpHelp();
focusBlock(state.active, { caret: END });
