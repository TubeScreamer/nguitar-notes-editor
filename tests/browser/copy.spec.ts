import { expect, test } from './editor';

test('the pasted song keeps headings, the fixed-width font and its columns', async ({ editor, page, context }) => {
  await editor.choose('File', 'Open the example');
  const text = await editor.text();
  // another page that accepts formatted text stands in for Google Docs
  const other = await context.newPage();
  await other.setContent('<div id="doc" contenteditable style="white-space:normal;width:900px"></div>');
  await other.locator('#doc').focus();
  await other.keyboard.press('ControlOrMeta+v');
  const doc = other.locator('#doc');
  await expect(doc.locator('h1')).toHaveText('Example song');
  await expect(doc.locator('h2')).toHaveText(['Intro', 'Verse 1']);
  const shown = (await doc.innerText()).replace(/\u00a0/g, ' ').split('\n').filter((row) => /^[eBGDAE]\|/.test(row));
  expect(shown).toEqual(text.split('\n').filter((row) => /^[eBGDAE]\|/.test(row)));
  const fonts = await doc.locator('p').evaluateAll((rows) => [...new Set(rows.map((row) => getComputedStyle(row).fontFamily))]);
  expect(fonts.join()).toContain('Courier New');
  expect(fonts).toHaveLength(1);
  await page.bringToFront();
});

test('notes can be pasted into a song in another tab', async ({ editor, context }) => {
  await editor.keys('One', 'Enter', 'tab', 'Enter', '5h7', 'ControlOrMeta+a', 'ControlOrMeta+c');
  const other = await context.newPage();
  await other.goto(editor.page.url());
  await other.keyboard.press('ControlOrMeta+v');
  await expect(other.locator('.tab')).toHaveCount(2);
});

test('text from another program becomes lines of the right type', async ({ editor, context }) => {
  const other = await context.newPage();
  await other.setContent('<textarea>verse 1\nam   f\nsome words</textarea>');
  await other.locator('textarea').focus();
  await other.keyboard.press('ControlOrMeta+a');
  await other.keyboard.press('ControlOrMeta+c');
  await editor.page.bringToFront();
  await editor.keys('Song', 'Enter', 'ControlOrMeta+v');
  expect(await editor.text()).toBe('Song\n\n[Verse 1]\nAm   F\nsome words');
  await editor.keys('Enter', 'tab', 'Enter', 'ControlOrMeta+v');
  await expect(editor.page.locator('#toast')).toHaveText('Only notes copied in this editor can be pasted into a tab.');
});

test('copying is announced', async ({ editor, page }) => {
  await editor.headerButton('Copy for Google Docs').click();
  await expect(page.locator('#toast')).toHaveText('Whole song copied. Paste it into a Google Doc.');
});
