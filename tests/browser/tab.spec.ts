import { expect, test, type Editor } from './editor';

const startTab = (editor: Editor) => editor.keys('Title', 'Enter', 'tab', 'Enter');
const notes = async (editor: Editor, name = 'G') => (await editor.string(1, name)).replace(/-+\|?$/gm, '');

test('notes, strings, gaps, bar lines and techniques from the keyboard', async ({ editor }) => {
  await startTab(editor);
  await editor.keys('57', 'ArrowDown', '9', 'Tab', '12', 'Space', 'x|7/9');
  expect(await notes(editor, 'D')).toBe('D|---9---12-x-|-7/9');
  expect(await notes(editor)).toBe('G|-5-7--------|');
});

test('chords, text and effects above the note just played', async ({ editor }) => {
  await startTab(editor);
  await editor.keys('5', 't', 'Riff', 'Enter');
  await editor.keys('7', 'c', 'f#m7', 'Enter');
  await editor.keys('5', 'e', 'P.S.', 'Enter', '7');
  expect(await editor.text()).toBe(`Title
   Riff
     F#m7
       P.S.
e|---------|
B|---------|
G|-5-7-5-7-|
D|---------|
A|---------|
E|---------|`);
});

test('a technique without a note is refused with a hint', async ({ editor, page }) => {
  await startTab(editor);
  await editor.keys('h');
  await expect(page.locator('#toast')).toHaveText('Type a fret number first, then h');
  expect(await notes(editor)).toBe('G|');
});

test('the buttons work on the note under the cursor, and typing goes on after them', async ({ editor }) => {
  await startTab(editor);
  await editor.keys('5');
  await editor.tool('Hammer-on').click();
  await editor.keys('7', 'Shift+ArrowLeft');
  await editor.keys('ArrowRight', '9');
  await editor.keys('Shift+Home');
  await editor.tool('Pitch shift').click();
  await expect(editor.line(1).locator('.effect')).toContainText('P.S.');
  await expect(editor.tool('Pitch shift')).toHaveAttribute('aria-pressed', 'true');
  await editor.keys('End');
  await editor.tool('Bar line').click();
  expect(await notes(editor)).toBe('G|-5h7-9-|');
});

test('the count stands behind the tab, and there is no repeat sign', async ({ editor, page }) => {
  await startTab(editor);
  await editor.keys('57:');
  await expect(page.locator('header')).not.toContainText(':||');
  for (let i = 0; i < 3; i++) await editor.headerButton('Repeat more').click();
  const text = await editor.text();
  expect(text).toContain('e|-----| *4');
  expect(text).toContain('G|-5-7-|');
});

test('the fretboard shows the note and adds notes', async ({ editor }) => {
  await startTab(editor);
  await editor.keys('5');
  await expect(editor.page.locator('.neck .lit')).toHaveAttribute('aria-label', 'G string fret 5');
  await editor.page.getByRole('button', { name: 'B string fret 8' }).click();
  await editor.page.getByRole('button', { name: 'G string fret 9' }).click({ modifiers: ['Shift'] });
  expect([await notes(editor, 'B'), await notes(editor)]).toEqual(['B|---8', 'G|-5-9']);
  await editor.page.getByRole('button', { name: 'Stack notes' }).click();
  await editor.page.getByRole('button', { name: 'D string fret 9' }).click();
  expect(await notes(editor, 'D')).toBe('D|---9');
  await editor.tool('Fretboard').click();
  await expect(editor.page.locator('.neck')).toHaveCount(0);
});

test('the owner sets the width by dragging, with buttons and as one long line', async ({ editor, page }) => {
  await startTab(editor);
  await editor.keys('57'.repeat(12));
  const rows = () => editor.line(1).locator('.row').count();
  const width = () => page.locator('#tool-row strong').textContent();
  expect([await rows(), await width()]).toEqual([1, '68']);

  const handle = (await page.locator('.width-handle').boundingBox())!;
  await page.mouse.move(handle.x + 7, handle.y + 40);
  await page.mouse.down();
  await page.mouse.move(handle.x - 290, handle.y + 40, { steps: 8 });
  await page.mouse.up();
  const narrow = Number(await width());
  expect(narrow).toBeGreaterThan(30);
  expect(narrow).toBeLessThan(45);
  expect(await rows()).toBe(2);
  expect((await editor.string(1)).replace(/\D/g, '')).toBe('57'.repeat(12));

  await editor.tool('Wider').click();
  expect(await width()).toBe(String(narrow + 4));
  await editor.tool('One long line').click();
  expect([await rows(), await width()]).toEqual([1, 'Any']);
});

test('one long line scrolls with the cursor and keeps the string names in sight', async ({ editor, page }) => {
  await startTab(editor);
  await editor.tool('One long line').click();
  await editor.keys('End', '57'.repeat(45));
  expect(await editor.line(1).locator('.row').count()).toBe(1);
  const sheet = (await page.locator('#sheet').boundingBox())!;
  for (const part of [page.locator('.cell.cursor'), page.locator('.string-name').first()]) {
    const box = (await part.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(sheet.x);
    expect(box.x + box.width).toBeLessThanOrEqual(sheet.x + sheet.width);
  }
});

test('a tab wider than a Google Docs page says so until it is narrowed', async ({ editor, page }) => {
  await startTab(editor);
  const warning = page.getByText('Wider than an upright Google Docs page');
  await editor.tool('One long line').click();
  await editor.keys('57'.repeat(20));
  await expect(warning).toBeVisible();
  await editor.tool('One long line').click();
  await expect(warning).toHaveCount(0);
});

test('a new tab takes the last width', async ({ editor, page }) => {
  await startTab(editor);
  await editor.tool('Narrower').click();
  await editor.keys('5', 'Enter', 'tab', 'Enter');
  await expect(page.locator('#tool-row strong')).toHaveText('64');
});

test('changing the tuning renames the strings and keeps the frets', async ({ editor, page }) => {
  await startTab(editor);
  await editor.keys('57');
  await page.locator('#tuning').selectOption('half');
  expect(await editor.text()).toBe('Title\neb|-----|\nBb|-----|\nGb|-5-7-|\nDb|-----|\nAb|-----|\nEb|-----|');
});

test('a click behind the last note goes on there and replaces nothing', async ({ editor }) => {
  await startTab(editor);
  await editor.keys('579', 'Enter', 'words');
  const fill = (await editor.line(1).locator('.string').nth(2).locator('.fill').boundingBox())!;
  await editor.page.mouse.click(fill.x + 60, fill.y + 8);
  await editor.keys('3');
  expect(await notes(editor)).toBe('G|-5-7-9-3');
});

test('after a double click on a bar, typing goes on where it was clicked', async ({ editor, page }) => {
  await startTab(editor);
  await editor.keys('57', ...Array(3).fill('ArrowDown'), '3');
  const clicked = editor.line(1).locator('.cell[data-column="0"][data-row="2"]');
  await clicked.dblclick();
  await editor.keys('Escape');
  await expect(page.locator('.cell.cursor')).toHaveAttribute('data-row', '2');
  await clicked.dblclick();
  await editor.keys('8');
  expect([await notes(editor), await notes(editor, 'E')]).toEqual(['G|-8-7', 'E|---3']);
});

test('the mouse does not damage a chord that is being written', async ({ editor, page }) => {
  await startTab(editor);
  await editor.keys('5', 'c', 'emin7');
  await editor.tool('Hammer-on').click();
  await editor.keys('7');
  await expect(editor.line(1).locator('.lane.chord')).toContainText('Em7');
  expect(await notes(editor)).toBe('G|-5h7');
  await editor.keys('Space', '9', 'c', 'amin');
  await page.getByRole('button', { name: 'B string fret 3' }).click();
  expect(await editor.text()).toMatch(/^ +Em7 Am$/m);
});

test('the cursor comes back to the string that was played in this tab', async ({ editor }) => {
  await startTab(editor);
  await editor.keys(...Array(3).fill('ArrowDown'), '5');
  await editor.line(1).locator('.lane.chord .cell').first().click();
  await editor.keys('am', 'Enter', '7');
  expect(await notes(editor, 'E')).toBe('E|-5-7');
});

test('undo puts the cursor back, so the next note does not join the one before', async ({ editor }) => {
  await startTab(editor);
  await editor.keys('1', 'Space', '5', 'ControlOrMeta+z', '2');
  expect(await notes(editor)).toBe('G|-1-2');
});

test('erasing: a digit, then the column, then the empty tab itself', async ({ editor }) => {
  await startTab(editor);
  await editor.keys('5', 'Space', '12', 'Backspace');
  expect(await notes(editor)).toBe('G|-5-1');
  await editor.keys('Backspace', 'Backspace', 'Backspace');
  expect(await notes(editor)).toBe('G|');
  await editor.keys('Backspace');
  await expect(editor.line(1)).toHaveClass(/text/);
});
