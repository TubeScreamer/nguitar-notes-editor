import { readFileSync } from 'node:fs';
import type { BrowserContext, Page } from '@playwright/test';
import { Editor, PAGE, expect, test } from './editor';

/** Where the editor looks for the latest version. Here a test answers instead of GitHub. */
const LATEST = 'https://raw.githubusercontent.com/TubeScreamer/nguitar-notes-editor/published/nguitar-notes.html';
const built = readFileSync('dist/nguitar-notes.html', 'utf8');
const own = built.match(/<meta name="version" content="([^"]*)">/)![1];
const asVersion = (version: string) => built.replace(`content="${own}"`, `content="${version}"`);

const publish = (context: BrowserContext, body: string) =>
  context.route(LATEST, (route) => route.fulfill({ body, contentType: 'text/plain', headers: { 'access-control-allow-origin': '*' } }));
const update = (editor: Editor) => editor.choose('File', 'Update to the latest version');
const toast = (page: Page) => page.locator('#toast');
const running = (page: Page) => page.locator('#version').textContent();

test('updating from the File menu goes on with the same song, also later and without internet', async ({ editor, page, context }) => {
  await publish(context, asVersion('9.0.0'));
  await editor.keys('Song', 'Enter', 'half a li');
  await update(editor);
  await expect(toast(page)).toHaveText('Updated to version 9.0.0');
  expect(await running(page)).toBe('9.0.0');
  expect(await page.evaluate(() => document.compatMode)).toBe('CSS1Compat');
  await editor.keys('ne', 'Enter', 'tab', 'Enter', '5h7');
  expect(await editor.text()).toContain('Song\nhalf a line\n');
  expect(await editor.string(2)).toContain('5h7');

  await context.setOffline(true);
  const later = new Editor(await context.newPage());
  await later.page.goto(PAGE);
  expect(await running(later.page)).toBe('9.0.0');
  await expect(later.line(1)).toHaveValue('half a line');
  await expect(toast(later.page)).toHaveText('');
});

test('a page that is up to date says so', async ({ editor, page, context }) => {
  await publish(context, built);
  await update(editor);
  await expect(toast(page)).toHaveText(`You have the latest version, ${own}`);
});

test('without internet, or with half a download, nothing changes', async ({ editor, page, context, problems }) => {
  await editor.keys('Song');
  await context.setOffline(true);
  await update(editor);
  await expect(toast(page)).toHaveText('Not updated. Check the internet connection and try again.');
  problems.length = 0; // Chrome reports the failed download by itself
  await context.setOffline(false);
  await publish(context, asVersion('9.0.0').slice(0, -2000));
  await update(editor);
  await expect(toast(page)).toContainText('Not updated. The download is not complete.');
  await editor.keys('!');
  await expect(editor.line(0)).toHaveValue('Song!');
  await page.reload();
  expect(await running(page)).toBe(own);
});

test('an update that does not start gives way to the version before', async ({ editor, page, context, problems }) => {
  await publish(context, asVersion('9.0.0').replace(/<script type="module"[^>]*>/, '$&throw new Error("broken");'));
  await editor.keys('Song');
  await update(editor);
  await expect(toast(page)).toHaveText(`Version 9.0.0 did not start, so you are back on ${own}. Your song is safe.`, { timeout: 15_000 });
  expect(problems.splice(0).join()).toContain('broken');
  await expect(editor.line(0)).toHaveValue('Song');
  await page.reload();
  expect(await running(page)).toBe(own);
});

test('an installed page that is newer than the kept update is the one that runs', async ({ editor, page }) => {
  await page.evaluate((html) => localStorage.setItem('nguitar-notes-trial-page', JSON.stringify({ version: '0.9.0', html })), asVersion('0.9.0'));
  await page.reload();
  expect(await running(page)).toBe(own);
  expect(await page.evaluate(() => localStorage.getItem('nguitar-notes-trial-page'))).toBeNull();
  await editor.keys('Song');
  await expect(editor.line(0)).toHaveValue('Song');
});
