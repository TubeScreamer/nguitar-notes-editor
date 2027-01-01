import { chromium, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { Editor, PAGE, expect, test } from './editor';

const KEY = 'nguitar-notes-trial'; // a page in the build folder keeps its song apart from the installed one
const texts = (page: Page) => page.locator('#sheet textarea').evaluateAll((lines) => lines.map((line) => (line as HTMLTextAreaElement).value));

test('a half-typed line is there after the tab was closed', async ({ editor, context }) => {
  await editor.keys('Song', 'Enter', 'half a li');
  await expect(editor.page.locator('#file')).toHaveText('Auto-saved');
  await editor.page.close();
  const again = await context.newPage();
  await again.goto(PAGE);
  expect(await texts(again)).toEqual(['Song', 'half a li']);
});

test('the song, the tuning and the width are there after Chrome was closed', async ({}, testInfo) => {
  const profile = testInfo.outputPath('profile');
  const start = () => chromium.launchPersistentContext(profile, { channel: 'chrome', headless: true });
  const first = await start();
  const editor = new Editor(first.pages()[0]);
  await editor.open();
  await editor.keys('Song', 'Enter', 'tab', 'Enter', '57');
  await editor.tool('Narrower').click();
  await editor.page.locator('#tuning').selectOption('dropd');
  await first.close();
  const second = await start();
  const [page] = second.pages();
  await page.goto(PAGE);
  expect(await texts(page)).toEqual(['Song']);
  await expect(page.locator('#tuning')).toHaveValue('dropd');
  await expect(page.locator('#tool-row strong')).toHaveText('64');
  await expect(page.locator('.note')).toHaveText(['5', '7']);
  await second.close();
});

test('two open tabs show the same song and keep the words of both', async ({ editor, context }) => {
  await editor.keys('Song', 'Enter', 'start');
  const other = new Editor(await context.newPage());
  await other.page.goto(PAGE);
  await other.keys(' second');
  await expect(editor.line(1)).toHaveValue('start second');
  await editor.page.bringToFront();
  await editor.keys(' first');
  await expect(editor.line(1)).toHaveValue('start second first');
  await expect(other.line(1)).toHaveValue('start second first');
});

test('a song kept by the first version opens', async ({ page }) => {
  const session = readFileSync('tests/sessions/v1-rough.gnotes', 'utf8');
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [KEY, JSON.stringify({ session, saved: '', file: null, tabWidth: null, fretboard: true })]);
  await page.goto(PAGE);
  await expect(page.locator('.line.title')).toHaveValue('Example song');
  await expect(page.locator('#tuning')).toHaveValue('half');
});

test('a kept song that cannot be read is set aside and reported', async ({ page }) => {
  await page.addInitScript((key) => sessionStorage.length || (sessionStorage.setItem('once', '1'), localStorage.setItem(key, '{"session":"{broken"}')), KEY);
  await page.goto(PAGE);
  await expect(page.locator('#toast')).toContainText('could not be read. It was set aside');
  expect(await page.evaluate((key) => localStorage.getItem(`${key}-unreadable`), KEY)).toBe('{"session":"{broken"}');
});

test('the header says so when the browser keeps nothing', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
  });
  await page.goto(PAGE);
  await page.keyboard.type('x');
  await expect(page.locator('#file')).toContainText('Auto-save is not working');
  await expect(page.getByRole('button', { name: 'Save to file' })).toBeVisible();
  const [question] = await Promise.all([page.waitForEvent('dialog'), page.close({ runBeforeUnload: true })]);
  expect(question.type()).toBe('beforeunload');
  await question.accept();
});

test('a tab with an older page stops instead of writing over a newer song', async ({ editor, context }) => {
  await editor.keys('Old');
  const other = await context.newPage();
  await other.goto(PAGE);
  const newer = JSON.stringify({ songId: 'x', session: '{"app":"guitar-notes","version":99}', saved: '', file: null, tabWidth: null, fretboard: true });
  await other.evaluate(([key, value]) => localStorage.setItem(key, value), [KEY, newer]);
  await expect(editor.page.locator('#file')).toHaveText('Reload this page to go on');
  await editor.keys(' words');
  expect(await other.evaluate((key) => localStorage.getItem(key), KEY)).toBe(newer);
});
