import { isNewer } from '../core/version';
import { KEY } from './storage';

/*
 * Chrome does not let a page change its own file. So an update is kept in the browser, and the page
 * that was installed starts it in its own place.
 *
 * An installed page can stay on a computer for years and has to start every later version. What the two
 * agree on may therefore never change: the key, the two fields, the version in the page's head, and the
 * mark that says the page has started.
 */
const PAGE_KEY = `${KEY}-page`;
const NOTICE_KEY = `${KEY}-notice`;
const TIME_TO_START = 3000;

interface KeptPage {
  version: string;
  html: string;
}

export const versionOf = (page: Document) => page.querySelector<HTMLMetaElement>('meta[name="version"]')?.content ?? '';
export const VERSION = versionOf(document);
export const keepPage = (page: KeptPage) => localStorage.setItem(PAGE_KEY, JSON.stringify(page));
export const markStarted = () => void (document.documentElement.dataset.started = '');
const hasStarted = () => 'started' in document.documentElement.dataset;

/** Starts the update kept in the browser. Returns false when there is none and this page is the one to use. */
export function startNewerPage(): boolean {
  const page = keptPage();
  if (!page) return false;
  document.open();
  document.write(page.html);
  document.close();
  setTimeout(() => {
    if (hasStarted()) return;
    localStorage.removeItem(PAGE_KEY);
    reloadWith(`Version ${page.version} did not start, so you are back on ${VERSION}. Your song is safe.`);
  }, TIME_TO_START);
  return true;
}

function keptPage(): KeptPage | null {
  try {
    const page = JSON.parse(localStorage.getItem(PAGE_KEY) ?? 'null') as KeptPage | null;
    if (page && isNewer(page.version, VERSION)) return page;
    // the same version may be the update itself, running right now
    if (page && isNewer(VERSION, page.version)) localStorage.removeItem(PAGE_KEY);
  } catch {
    // a browser that keeps nothing has no update either
  }
  return null;
}

/** Loads the page again and has it say something. */
export function reloadWith(notice: string): void {
  sessionStorage.setItem(NOTICE_KEY, notice);
  location.reload();
}

/** What the page was to say after it was loaded again, once. */
export function takeNotice(): string | null {
  try {
    const notice = sessionStorage.getItem(NOTICE_KEY);
    sessionStorage.removeItem(NOTICE_KEY);
    return notice;
  } catch {
    return null;
  }
}
