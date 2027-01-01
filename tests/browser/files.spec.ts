import { readFileSync } from 'node:fs';
import { type BrowserContext, type Page } from '@playwright/test';
import { Editor, expect, test } from './editor';

/*
 * Chrome's own dialogs cannot be used by a test, and a page opened from the disk gets no file without
 * them. So these tests serve the built page under a local address. There the browser's private
 * storage gives real files, and two stand-ins for the dialogs hand them out.
 */
const ADDRESS = 'http://localhost/nguitar-notes.html';

async function openServed(context: BrowserContext): Promise<Editor> {
  await context.route(ADDRESS, (route) => route.fulfill({ contentType: 'text/html', body: readFileSync('dist/nguitar-notes.html') }));
  const page = await context.newPage();
  await page.addInitScript(() => {
    const asked: string[] = [];
    const file = async (name: string) => {
      const handle = await (await navigator.storage.getDirectory()).getFileHandle(name, { create: true });
      // real files from a dialog can be asked for permission; private ones need no asking
      (FileSystemFileHandle.prototype as unknown as Record<string, unknown>).requestPermission ??= async () => 'granted';
      return handle;
    };
    Object.assign(window, {
      asked,
      fileName: '',
      showSaveFilePicker: async ({ suggestedName }: { suggestedName: string }) => {
        asked.push(`save ${suggestedName}`);
        return file((window as unknown as { fileName: string }).fileName || suggestedName);
      },
      showOpenFilePicker: async () => {
        asked.push('load');
        return [await file((window as unknown as { fileName: string }).fileName)];
      },
    });
    (FileSystemFileHandle.prototype as unknown as Record<string, unknown>).requestPermission ??= async () => 'granted';
  });
  await page.goto(ADDRESS);
  return new Editor(page);
}

const asked = (page: Page) => page.evaluate(() => (window as unknown as { asked: string[] }).asked);
const nextFile = (page: Page, name: string) => page.evaluate((fileName) => void Object.assign(window, { fileName }), name);
const readFile = (page: Page, name: string) =>
  page.evaluate(async (file) => (await (await (await navigator.storage.getDirectory()).getFileHandle(file)).getFile()).text(), name);
const writeFile = (page: Page, name: string, text: string) =>
  page.evaluate(async ([file, content]) => {
    const handle = await (await navigator.storage.getDirectory()).getFileHandle(file, { create: true });
    const out = await handle.createWritable();
    await out.write(content);
    await out.close();
  }, [name, text]);
/** Answers the question about unsaved changes. Typing goes on once the page has put the cursor back. */
async function answer(page: Page, name: string): Promise<void> {
  const isOver = page.evaluate(() => new Promise<void>((resolve) => document.querySelector('dialog')!.addEventListener('close', () => setTimeout(resolve), { once: true })));
  await page.getByRole('dialog').getByRole('button', { name }).click();
  await isOver;
}
const toast = (editor: Editor) => editor.page.locator('#toast');
const status = (editor: Editor) => editor.page.locator('#file');

test('save under a name, change, save again without a question, and load it back', async ({ context }) => {
  const editor = await openServed(context);
  await editor.newSong();
  await editor.keys('My: song?', 'Enter', 'am f', 'Enter', 'tab', 'Enter', '57');
  await editor.choose('File', 'Save Session As');
  await expect(toast(editor)).toHaveText('Session saved in My song.gnotes');
  await expect(status(editor)).toHaveText('My songSaved to file');
  await editor.keys('9');
  await expect(status(editor)).toHaveText('My songAuto-saved');
  await editor.keys('ControlOrMeta+s');
  await expect(status(editor)).toHaveText('My songSaved to file');
  expect(await asked(editor.page)).toEqual(['save My song.gnotes']);
  const text = await editor.text();

  await editor.newSong();
  await nextFile(editor.page, 'My song.gnotes');
  await editor.keys('ControlOrMeta+o');
  await expect(toast(editor)).toHaveText('Loaded My song.gnotes');
  expect(await editor.text()).toBe(text);
  await expect(status(editor)).toHaveText('My songSaved to file');
});

test('typing goes on at the cursor after saving with the button', async ({ context }) => {
  const editor = await openServed(context);
  await editor.newSong();
  await editor.keys('Song', 'Enter', 'one three', ...Array(5).fill('ArrowLeft'));
  await editor.headerButton('Save to file').click();
  await expect(toast(editor)).toContainText('Session saved');
  await editor.keys('two ');
  await expect(editor.line(1)).toHaveValue('one two three');
});

test('after closing and reopening, saving goes to the same file without a question', async ({ context }) => {
  const first = await openServed(context);
  await first.newSong();
  await first.keys('Song', 'ControlOrMeta+s');
  await expect(toast(first)).toContainText('Session saved');
  await first.page.close();
  const again = await openServed(context);
  await expect(status(again)).toHaveText('SongSaved to file');
  await again.keys(' again', 'ControlOrMeta+s');
  await expect(toast(again)).toHaveText('Session saved in Song.gnotes');
  expect(await asked(again.page)).toEqual([]);
  expect(await readFile(again.page, 'Song.gnotes')).toContain('Song again');
});

test('a tab never saves into the file it had before another tab opened another song', async ({ context }) => {
  const first = await openServed(context);
  await first.newSong();
  await first.keys('First', 'ControlOrMeta+s');
  await expect(toast(first)).toContainText('First.gnotes');
  const second = await openServed(context);
  await second.newSong();
  await second.keys('Second', 'ControlOrMeta+s');
  await expect(toast(second)).toContainText('Second.gnotes');
  await first.page.bringToFront();
  await expect(first.line(0)).toHaveValue('Second');
  await first.keys(' more', 'ControlOrMeta+s');
  await expect(toast(first)).toHaveText('Session saved in Second.gnotes');
  expect(await readFile(first.page, 'First.gnotes')).toContain('"First"');
  expect(await readFile(first.page, 'Second.gnotes')).toContain('Second more');
});

test('loading over unsaved changes asks first', async ({ context }) => {
  const editor = await openServed(context);
  await writeFile(editor.page, 'Other.gnotes', readFileSync('tests/sessions/v1-rough.gnotes', 'utf8'));
  await editor.newSong();
  await editor.keys('Mine');
  const load = async (choice: string) => {
    await nextFile(editor.page, 'Other.gnotes');
    await editor.choose('File', 'Load Session');
    await nextFile(editor.page, '');
    await answer(editor.page, choice);
  };
  await load('Cancel');
  await expect(editor.line(0)).toHaveValue('Mine');
  await editor.keys('!');
  await expect(editor.line(0)).toHaveValue('Mine!');
  await load('Save first');
  await expect(editor.line(0)).toHaveValue('Example song');
  expect(await readFile(editor.page, 'Mine!.gnotes')).toContain('Mine!');
  await editor.keys(' changed');
  await load('Replace without saving');
  await expect(editor.line(0)).toHaveValue('Example song');
  expect(await readFile(editor.page, 'Other.gnotes')).not.toContain('changed');
});

test('a save that ends after another song was opened does not tie its file to that song', async ({ context }) => {
  const editor = await openServed(context);
  await editor.newSong();
  await editor.keys('First');
  await editor.page.evaluate(() => {
    const dialog = window.showSaveFilePicker!;
    window.showSaveFilePicker = async (options) => {
      await new Promise<void>((resolve) => Object.assign(window, { confirmName: resolve }));
      return dialog(options);
    };
  });
  await editor.keys('ControlOrMeta+s');
  const other = await openServed(context);
  await other.choose('File', 'New song');
  await other.page.getByRole('button', { name: 'Replace without saving' }).click();
  await expect(other.line(0)).toHaveValue('');
  await other.keys('Second');
  await expect(editor.line(0)).toHaveValue('Second');
  await editor.page.evaluate(() => (window as unknown as { confirmName(): void }).confirmName());
  await expect(toast(editor)).toHaveText('Session saved in First.gnotes');
  await expect(status(editor)).toHaveText('Auto-saved');
  await other.keys('ControlOrMeta+s');
  await expect(toast(other)).toHaveText('Session saved in Second.gnotes');
  expect(await readFile(other.page, 'First.gnotes')).toContain('"First"');
});

test('words added in another tab while the song is being saved first are not thrown away', async ({ context }) => {
  const editor = await openServed(context);
  await editor.newSong();
  await editor.keys('Song');
  const other = await openServed(context);
  await editor.page.bringToFront();
  await editor.page.evaluate(() => {
    const dialog = window.showSaveFilePicker!;
    window.showSaveFilePicker = async (options) => {
      await new Promise<void>((resolve) => Object.assign(window, { confirmName: resolve }));
      return dialog(options);
    };
  });
  await editor.choose('File', 'New song');
  await editor.page.getByRole('button', { name: 'Save first' }).click();
  await other.keys(' and more');
  await expect(editor.line(0)).toHaveValue('Song and more');
  await editor.page.evaluate(() => (window as unknown as { confirmName(): void }).confirmName());
  await expect(editor.page.getByRole('dialog')).toBeVisible();
  await expect(editor.line(0)).toHaveValue('Song and more');
});

test('a file that something else changed is not overwritten', async ({ context }) => {
  const editor = await openServed(context);
  await editor.newSong();
  await editor.keys('Song', 'ControlOrMeta+s');
  await expect(toast(editor)).toContainText('Session saved');
  await editor.page.waitForTimeout(20); // file times have steps of some milliseconds
  await writeFile(editor.page, 'Song.gnotes', 'from the other laptop');
  await editor.keys('!', 'ControlOrMeta+s');
  await expect(toast(editor)).toContainText('Not saved. Song.gnotes was changed by something else.');
  await expect(status(editor)).toHaveText('SongAuto-saved');
  expect(await readFile(editor.page, 'Song.gnotes')).toBe('from the other laptop');
});

test('an unrelated file is named and refused, and the song stays', async ({ context }) => {
  const editor = await openServed(context);
  await writeFile(editor.page, 'notes.txt', 'just text');
  await editor.newSong();
  await editor.keys('Mine');
  await nextFile(editor.page, 'notes.txt');
  await editor.choose('File', 'Load Session');
  await expect(toast(editor)).toHaveText('notes.txt is not a guitar notes session. Nothing was changed.');
  await expect(editor.line(0)).toHaveValue('Mine');
});

test('a failed or refused save is reported and nothing counts as saved', async ({ context }) => {
  const editor = await openServed(context);
  await editor.newSong();
  await editor.keys('Song', 'ControlOrMeta+s');
  await expect(status(editor)).toHaveText('SongSaved to file');
  await editor.keys(' two');
  await editor.page.evaluate(() => (FileSystemFileHandle.prototype.createWritable = () => Promise.reject(new Error('The disk is full.'))));
  await editor.keys('ControlOrMeta+s');
  await expect(toast(editor)).toHaveText('Not saved. The disk is full.');
  await expect(status(editor)).toHaveText('SongAuto-saved');
  await editor.page.evaluate(() => (FileSystemFileHandle.prototype.requestPermission = async () => 'denied'));
  await editor.keys('ControlOrMeta+s');
  await expect(toast(editor)).toHaveText('Not saved. Chrome was not allowed to change Song.gnotes.');
  await expect(status(editor)).toHaveText('SongAuto-saved');
});

test('without save dialogs, saving downloads the file and loading uses the file chooser', async ({ page }) => {
  await page.addInitScript(() => Object.assign(window, { showSaveFilePicker: undefined, showOpenFilePicker: undefined }));
  const editor = new Editor(page);
  await editor.open();
  await editor.keys('Song', 'Enter', 'words');
  const [download] = await Promise.all([page.waitForEvent('download'), editor.keys('ControlOrMeta+s')]);
  expect(download.suggestedFilename()).toBe('Song.gnotes');
  const path = await download.path();
  await expect(status(editor)).toHaveText('Auto-saved'); // the page cannot see whether the download worked
  await editor.keys(' changed');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), editor.choose('File', 'Load Session')]);
  await chooser.setFiles({ name: 'Song.gnotes', mimeType: 'application/json', buffer: readFileSync(path) });
  await answer(page, 'Replace without saving');
  await expect(editor.line(1)).toHaveValue('words');
});
