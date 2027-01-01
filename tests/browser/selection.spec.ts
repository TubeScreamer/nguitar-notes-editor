import { expect, test, type Editor } from './editor';

/** Title, chords over words, and a tab. */
async function verse(editor: Editor): Promise<void> {
  await editor.keys('Song', 'Enter', 'am          f', 'Enter', 'Words go under the chords', 'Enter', 'tab', 'Enter', '57|97', 'Enter', 'last line');
}
const CHAR = 9.633; // width of a character; clicks aim at the middle of one
async function pointAt(editor: Editor, index: number, column: number) {
  const box = (await editor.line(index).boundingBox())!;
  return { x: box.x + 6 + column * CHAR, y: box.y + box.height / 2 };
}
async function drag(editor: Editor, from: { x: number; y: number }, to: { x: number; y: number }) {
  const { mouse } = editor.page;
  await mouse.move(from.x, from.y);
  await mouse.down();
  await mouse.move(to.x, to.y, { steps: 6 });
  await mouse.up();
}
const cell = (editor: Editor, column: number, row: number) => editor.line(3).locator(`.cell[data-column="${column}"][data-row="${row}"]`);

for (const [place, index] of [['the title', 0], ['a line of words', 2], ['a tab', 3]] as const)
  test(`select-all from ${place} takes the whole song`, async ({ editor, page }) => {
    await verse(editor);
    const whole = await editor.text();
    if (index === 3) await cell(editor, 0, 2).click();
    else await editor.line(index).click();
    await editor.keys('ControlOrMeta+a');
    await expect(page.locator('.in-selection')).toHaveCount(5);
    expect((await editor.copied(() => editor.keys('ControlOrMeta+c'))).text).toBe(whole);
  });

test('the whole song can be cut and pasted back, title and hand-set types included', async ({ editor }) => {
  await editor.keys('Song', 'Enter', 'A', 'Enter', 'am f');
  await editor.line(1).click();
  await editor.headerButton('Chords').click();
  await editor.headerButton('Text').click();
  await expect(editor.line(1)).toHaveClass(/text/);
  await editor.keys('ControlOrMeta+a', 'ControlOrMeta+x');
  await expect(editor.lines).toHaveCount(1);
  await editor.keys('ControlOrMeta+v');
  await expect(editor.lines).toHaveCount(3);
  await expect(editor.line(0)).toHaveClass(/title/);
  await expect(editor.line(0)).toHaveValue('Song');
  await expect(editor.line(1)).toHaveClass(/text/);
  await expect(editor.line(2)).toHaveClass(/chords/);
});

test('whole lines are selected with Shift and the arrows, copied and pasted elsewhere', async ({ editor, page }) => {
  await verse(editor);
  await editor.line(1).click();
  await editor.keys('Shift+ArrowDown', 'Shift+ArrowDown');
  await expect(page.locator('#tool-row strong')).toHaveText('2 lines selected');
  await editor.keys('ControlOrMeta+c');
  await editor.clickEnd(4);
  await editor.keys('ControlOrMeta+v');
  expect((await editor.text()).split('\n').slice(-3)).toEqual(['last line', 'Am          F', 'Words go under the chords']);
  await editor.keys('ControlOrMeta+z');
  expect(await editor.text()).toMatch(/last line$/);
});

test('a box takes chords with the words under them and never half a chord', async ({ editor }) => {
  await editor.keys('Song', 'Enter', 'gsus2  am  f', 'Enter', 'some words here', 'Enter', 'next ');
  await drag(editor, await pointAt(editor, 1, 3), await pointAt(editor, 2, 9));
  const copied = await editor.copied(() => editor.tool('Copy').click());
  expect(copied.text).toBe('Gsus2  Am\nsome word');
  await editor.clickEnd(3);
  await editor.keys('ControlOrMeta+v');
  expect((await editor.text()).split('\n').slice(-2)).toEqual(['     Gsus2  Am', 'next some word']);
});

test('a box pasted into the title goes below it', async ({ editor }) => {
  await editor.keys('Song', 'Enter', 'am  f', 'Enter', 'some words');
  await drag(editor, await pointAt(editor, 1, 0), await pointAt(editor, 2, 4));
  await editor.keys('ControlOrMeta+c');
  await editor.clickEnd(0);
  await editor.keys('ControlOrMeta+v');
  expect((await editor.text()).split('\n').slice(0, 3)).toEqual(['Song', 'Am', 'some']);
});

test('dragging inside a tab selects notes, and the dashes belong to the note before them', async ({ editor }) => {
  await verse(editor);
  // the tab is closed now and opens with this very click; nothing may move under the mouse meanwhile
  const from = (await cell(editor, 0, 2).boundingBox())!;
  const to = (await cell(editor, 1, 3).boundingBox())!;
  await drag(editor, { x: from.x + 4, y: from.y + 10 }, { x: to.x + to.width + 4, y: to.y + 10 });
  await expect(editor.line(3).locator('.cell.selected')).toHaveCount(4);
  expect((await editor.copied(() => editor.keys('ControlOrMeta+c'))).text).toContain('G|-5-7-|');
});

test('a click below an open tab stays where it was clicked', async ({ editor }) => {
  await verse(editor);
  await cell(editor, 0, 2).click();
  const before = (await editor.line(4).boundingBox())!;
  await editor.page.mouse.move(before.x + 20, before.y + 8);
  await editor.page.mouse.down();
  expect((await editor.line(4).boundingBox())!.y).toBe(before.y);
  await editor.page.mouse.up();
  await expect(editor.line(4)).toBeFocused();
  await expect(editor.page.locator('.neck')).toHaveCount(0);
});

test('a double click selects a bar, which can be pasted after it', async ({ editor }) => {
  await verse(editor);
  await cell(editor, 0, 2).dblclick();
  await editor.keys('ControlOrMeta+c', 'End', 'ControlOrMeta+v');
  expect(await editor.string(3)).toMatch(/^G\|-5-7-\|-9-7-5-7-+\|$/);
});

test('copied notes go in right after the selection when nothing else was clicked', async ({ editor }) => {
  await verse(editor);
  await cell(editor, 0, 2).dblclick();
  await editor.keys('ControlOrMeta+c', 'ControlOrMeta+v');
  expect(await editor.string(3)).toMatch(/^G\|-5-7-5-7-\|-9-7-+\|$/);
});

test('only the chords are copied from chords, words and a tab', async ({ editor }) => {
  await editor.keys('Song', 'Enter', 'am  f', 'Enter', 'words', 'Enter', 'tab', 'Enter', '5', 'c', 'dm', 'Enter', '7', 'ControlOrMeta+a');
  expect((await editor.copied(() => editor.tool('Copy only the chords').click())).text).toBe('Am  F\nDm');
});

test('a song keeps its title line when the title is deleted, and takes a cut title back', async ({ editor }) => {
  await editor.keys('Song', 'Enter', 'tab', 'Enter', '5');
  await editor.line(0).click();
  await editor.keys('Shift+ArrowDown', 'ControlOrMeta+x');
  await expect(editor.line(0)).toHaveClass(/title/);
  await expect(editor.line(0)).toHaveValue('');
  await expect(editor.line(1)).toHaveClass(/tab/);
  await editor.keys('ControlOrMeta+v');
  await expect(editor.line(0)).toHaveValue('Song');
});

test('selected lines are deleted, and Escape only ends the selection', async ({ editor, page }) => {
  await verse(editor);
  await editor.line(1).click();
  await editor.keys('Shift+ArrowDown', 'Shift+ArrowDown', 'Escape');
  await expect(page.locator('.in-selection')).toHaveCount(0);
  await expect(editor.lines).toHaveCount(5);
  await editor.line(1).click();
  await editor.keys('Shift+ArrowDown', 'Shift+ArrowDown');
  await editor.tool('Delete').click();
  await expect(editor.lines).toHaveCount(3);
});
