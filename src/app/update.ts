import { isNewer, isVersion } from '../core/version';
import { toast } from './dom';
import { VERSION, keepPage, reloadWith, versionOf } from './newer-page';

/** Every release puts its page here. The files of a release itself may not be read by a page. */
const LATEST = 'https://raw.githubusercontent.com/TubeScreamer/nguitar-notes-editor/published/nguitar-notes.html';
const LONGEST_WAIT = 30_000;

/** Gets the latest version from GitHub and goes on in it. This is the only time the editor uses the internet. */
export async function update(): Promise<void> {
  toast('Looking for a newer version');
  const html = await download();
  if (html === null) return toast('Not updated. Check the internet connection and try again.');
  const page = new DOMParser().parseFromString(html, 'text/html');
  const version = versionOf(page);
  if (page.title !== document.title || !isVersion(version) || !html.trimEnd().endsWith('</html>')) return toast('Not updated. The download is not complete. Try again in a few minutes.');
  if (!isNewer(version, VERSION)) return toast(`You have the latest version, ${VERSION}`);
  try {
    keepPage({ version, html });
  } catch {
    return toast('Not updated. This browser does not let the page keep the new version.');
  }
  reloadWith(`Updated to version ${version}`);
}

async function download(): Promise<string | null> {
  try {
    const answer = await fetch(LATEST, { cache: 'no-store', signal: AbortSignal.timeout(LONGEST_WAIT) });
    return answer.ok ? await answer.text() : null;
  } catch {
    return null;
  }
}
