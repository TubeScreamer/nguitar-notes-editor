import { expect, test } from './editor';

test('a whole song is typed with the keyboard alone', async ({ editor }) => {
  await editor.keys('My song', 'Enter', 'intro', 'Enter', 'tab', 'Enter');
  await editor.keys('5h7', 'Space', '7b9', '~', '|57', 'Enter');
  await editor.keys('verse 1', 'Enter', 'am          f', 'Enter', 'Words go under the chords');
  expect(await editor.text()).toBe(`My song

[Intro]
       ~~~
e|---------|-----|
B|---------|-----|
G|-5h7-7b9-|-5-7-|
D|---------|-----|
A|---------|-----|
E|---------|-----|

[Verse 1]
Am          F
Words go under the chords`);
});

test('words stay as typed, also when they begin like a chord', async ({ editor }) => {
  await editor.keys('Title', 'Enter', 'A girl like you', 'Enter', 'a big dream', 'Enter', 'Am I right', 'Enter', 'Dad and a cab', 'Enter');
  expect(await editor.text()).toBe('Title\nA girl like you\na big dream\nAm I right\nDad and a cab');
});

test('the Tab key changes the type of an empty line and moves ahead on a chord line', async ({ editor }) => {
  await editor.keys('Title', 'Enter', 'Tab');
  await expect(editor.line(1)).toHaveClass(/chords/);
  await editor.keys('am', 'Tab', 'f', 'Tab', 'gsus2');
  await expect(editor.line(1)).toHaveClass(/chords/);
  await editor.keys('Enter');
  await expect(editor.line(1)).toHaveValue('Am  F   Gsus2');
  await expect(editor.line(2)).toHaveClass(/chords/);
  await editor.keys('Tab');
  await expect(editor.line(2)).toHaveClass(/tab/);
  await editor.keys('Tab');
  await expect(editor.line(2)).toHaveClass(/section/);
  await editor.keys('Tab');
  await expect(editor.line(2)).toHaveClass(/text/);
  await editor.keys('ab', 'Tab', 'c');
  await expect(editor.line(2)).toHaveValue('ab    c');
});

test('a chord put between others leaves them above their words', async ({ editor }) => {
  await editor.keys('Title', 'Enter', 'am          f      c', 'Enter');
  await editor.line(1).click({ position: { x: 1, y: 8 } });
  await editor.keys(...Array(5).fill('ArrowRight'), 'gsus2');
  await expect(editor.line(1)).toHaveValue('Am   Gsus2  F      C');
  await editor.keys(...Array(4).fill('Backspace'));
  await expect(editor.line(1)).toHaveValue('Am   G      F      C');
});

test('a chord goes above a word with Alt and the up arrow', async ({ editor }) => {
  await editor.keys('Title', 'Enter', 'Words go under', 'Alt+ArrowUp', 'em', 'ArrowDown');
  expect(await editor.text()).toBe('Title\n         Em\nWords go under');
});

test('a word that is not a chord is pointed out and left as typed', async ({ editor }) => {
  await editor.keys('Title', 'Enter', 'Tab', 'Am hello G ');
  await expect(editor.page.locator('#tool-row .problem')).toHaveText('Not a chord name: hello');
  await editor.keys('Enter');
  await expect(editor.line(1)).toHaveValue('Am hello G');
});

test('a part is added from the menu, and a typed one is corrected', async ({ editor }) => {
  await editor.keys('Title', 'Enter');
  await editor.choose('Part', 'Chorus');
  await editor.keys('la la', 'Enter', 'verse 2', 'Enter');
  expect(await editor.text()).toBe('Title\n\n[Chorus]\nla la\n\n[Verse 2]');
  await editor.choose('Part', 'Another name');
  await editor.keys('Crazy middle', 'Enter');
  await expect(editor.line(4)).toHaveClass(/section/);
  await expect(editor.line(4)).toHaveValue('Crazy middle');
});

test('Enter splits a line and Backspace joins it again', async ({ editor }) => {
  await editor.keys('Title', 'Enter', 'one two', ...Array(3).fill('ArrowLeft'), 'Enter');
  await expect(editor.line(2)).toHaveValue('two');
  await editor.keys('Backspace');
  await expect(editor.line(1)).toHaveValue('one two');
  await expect(editor.lines).toHaveCount(2);
});

test('arrow keys go through every line and the cursor is never behind the header', async ({ editor, page }) => {
  await page.setViewportSize({ width: 1100, height: 600 });
  await editor.keys('Title', 'Enter');
  for (let i = 0; i < 25; i++) await editor.keys(`line ${i}`, 'Enter');
  await editor.keys('tab', 'Enter', '57', 'Enter');
  for (let i = 0; i < 12; i++) await editor.keys(`more ${i}`, 'Enter');
  const isInSight = () =>
    page.evaluate(() => {
      const focused = document.activeElement!;
      const at = (focused.querySelector('.cursor') ?? focused).getBoundingClientRect();
      return at.top >= document.querySelector('header')!.getBoundingClientRect().bottom && at.bottom <= innerHeight;
    });
  for (let i = 0; i < 50; i++) {
    await editor.keys('ArrowUp');
    expect(await isInSight(), `after ${i + 1} times up`).toBe(true);
  }
  await expect(editor.line(0)).toBeFocused();
  for (let i = 0; i < 50; i++) await editor.keys('ArrowDown');
  expect(await isInSight()).toBe(true);
  await expect(editor.lines.last()).toBeFocused();
});

test('undo steps back through typing, tabs, deleted lines and the tuning', async ({ editor, page }) => {
  await editor.keys('Title', 'Enter', 'one', 'Enter', 'tab', 'Enter', '57');
  const before = await editor.text();
  await page.locator('#tuning').selectOption('dropd');
  await editor.keys('ControlOrMeta+a', 'Delete');
  expect(await editor.text()).toBe('');
  await editor.keys('ControlOrMeta+z');
  expect(await editor.text()).toContain('D|-----|');
  await editor.keys('ControlOrMeta+z');
  expect(await editor.text()).toBe(before);
  await editor.keys('ControlOrMeta+z');
  expect(await editor.string(2)).toMatch(/^G\|-5-+\|$/);
  for (let i = 0; i < 20; i++) await editor.keys('ControlOrMeta+z');
  await expect(editor.line(0)).toHaveValue('');
  await expect(editor.headerButton('Undo')).toBeDisabled();
});

test('too many steps back can be taken again, until something new is typed', async ({ editor }) => {
  await editor.keys('Title', 'Enter', 'am f', 'Enter', 'tab', 'Enter', '57');
  const whole = await editor.text();
  for (let i = 0; i < 40; i++) await editor.keys('ControlOrMeta+z');
  await expect(editor.line(0)).toHaveValue('');
  for (let i = 0; i < 40; i++) await editor.keys('ControlOrMeta+Shift+z');
  expect(await editor.text()).toBe(whole);
  await expect(editor.headerButton('Redo')).toBeDisabled();
  await editor.headerButton('Undo').click();
  await expect(editor.headerButton('Redo')).toBeEnabled();
  await editor.keys('9');
  await expect(editor.headerButton('Redo')).toBeDisabled();
});

test('undo takes back a word at a time and leaves the cursor where the change was', async ({ editor }) => {
  await editor.keys('Title', 'Enter', 'hello big world', ...Array(6).fill('ArrowLeft'), 'xyz', 'ControlOrMeta+z');
  await expect(editor.line(1)).toHaveValue('hello big world');
  await editor.keys('ger');
  await expect(editor.line(1)).toHaveValue('hello bigger world');
});

test('a long text can be undone from its beginning', async ({ editor }) => {
  await editor.keys('Title', 'Enter', 'keep this', 'Enter');
  await editor.keys('word '.repeat(80));
  for (let i = 0; i < 170; i++) await editor.keys('ControlOrMeta+z');
  await expect(editor.line(0)).toHaveValue('');
});

test('spaces typed for the next chord stay when the song is saved, copied, or the window changes', async ({ editor, page, context }) => {
  await editor.keys('Title', 'Enter', 'Tab', 'am', 'Tab');
  await editor.headerButton('Copy for Google Docs').click();
  const other = await context.newPage();
  await other.bringToFront();
  await page.bringToFront();
  await editor.keys('f');
  await expect(editor.line(1)).toHaveValue('Am  F');
});

test('Enter and Backspace at the start of a line keep the type set by hand', async ({ editor }) => {
  await editor.keys('Title', 'Enter');
  await editor.choose('Part', 'Another name');
  await editor.keys('Crazy middle', ...Array(12).fill('ArrowLeft'), 'Enter');
  await expect(editor.line(1)).toHaveClass(/text/);
  await expect(editor.line(2)).toHaveValue('Crazy middle');
  await expect(editor.line(2)).toHaveClass(/section/);
  await editor.keys('Backspace');
  await expect(editor.line(1)).toHaveValue('Crazy middle');
  await expect(editor.line(1)).toHaveClass(/section/);
});

test('the arrows go through a wrapped line and out of it', async ({ editor, page }) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  await editor.keys('Title', 'Enter', 'many words in a long line of lyrics '.repeat(6), 'Enter', 'last');
  await editor.keys('ArrowUp');
  await expect(editor.line(1)).toBeFocused();
  for (let i = 0; i < 6; i++) await editor.keys('ArrowUp');
  await expect(editor.line(0)).toBeFocused();
  await editor.keys('ArrowDown', 'ArrowDown');
  await expect(editor.line(1)).toBeFocused();
  for (let i = 0; i < 4; i++) await editor.keys('ArrowDown');
  await expect(editor.line(2)).toBeFocused();
});

test('shortcuts and tab letters work while another alphabet is switched on', async ({ editor, page }) => {
  const press = (key: string, code: string, ctrlKey = false) =>
    page.evaluate((init) => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true })), { key, code, ctrlKey });
  await editor.keys('Title', 'Enter', 'tab', 'Enter', '5');
  await press('р', 'KeyH');
  await editor.keys('7');
  expect(await editor.string(1)).toContain('5h7');
  await press('я', 'KeyZ', true);
  expect(await editor.string(1)).not.toContain('5h7');
  await press('ф', 'KeyA', true);
  await expect(page.locator('.in-selection')).toHaveCount(2);
});

test('a chord line gets its count from the button, in plain letters behind the chords', async ({ editor, page }) => {
  const times = page.locator('.times');
  await editor.keys('Title', 'Enter', 'Tab');
  await expect(editor.headerButton('Repeat more')).toBeDisabled();
  await editor.keys('am', 'Tab', 'f ');
  for (let i = 0; i < 3; i++) await editor.headerButton('Repeat more').click();
  await expect(times).toHaveText(/ \*4$/);
  await expect(page.locator('#repeat-count')).toHaveText('*4');
  const look = (element: Element) => [getComputedStyle(element).fontWeight, getComputedStyle(element).color];
  expect(await times.evaluate(look)).toEqual(['400', await editor.line(0).evaluate((title) => getComputedStyle(title).color)]);
  await editor.keys('x244xx c'); // typing goes on among the chords, in front of the count
  await expect(editor.line(1)).toHaveValue('Am  F x244xx C');
  const ends = await times.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element.querySelector('span')!);
    const chords = range.getBoundingClientRect();
    range.selectNodeContents(element.lastChild!);
    return { chords: chords.right, count: range.getBoundingClientRect().left, field: element.previousElementSibling!.getBoundingClientRect().top, top: element.getBoundingClientRect().top };
  });
  expect(ends.count).toBeGreaterThanOrEqual(ends.chords);
  expect(Math.abs(ends.top - ends.field)).toBeLessThan(1);
  await editor.keys('Enter', 'words');
  expect(await editor.text()).toBe('Title\nAm  F x244xx C  *4\nwords');
  await page.reload();
  expect(await editor.text()).toBe('Title\nAm  F x244xx C  *4\nwords');
  await editor.line(1).click();
  for (let i = 0; i < 3; i++) await editor.headerButton('Repeat less').click();
  await expect(times).toHaveCount(0);
  await editor.headerButton('Undo').click();
  await expect(times).toHaveText(/ \*2$/);
});

test('the count keeps to the end of its line when lines are split, joined, copied or made into text', async ({ editor }) => {
  await editor.keys('Title', 'Enter', 'Tab', 'am f c');
  await editor.headerButton('Repeat more').click();
  await editor.keys('ArrowLeft', 'Enter');
  expect(await editor.text()).toBe('Title\nAm F\nC  *2');
  await editor.keys(' ', 'ArrowLeft', 'Backspace'); // right after Enter the cursor is at the start
  expect(await editor.text()).toBe('Title\nAm F C  *2');
  await editor.keys('ControlOrMeta+a', 'ControlOrMeta+c', 'ControlOrMeta+v');
  expect(await editor.text()).toBe('Title\nAm F C  *2\nTitle\nAm F C  *2');
  await editor.line(1).click();
  await editor.headerButton('Text').click();
  await expect(editor.line(1)).toHaveValue('Am F C  *2');
  await editor.headerButton('Chords').click();
  await expect(editor.line(1)).toHaveValue('Am F C');
  expect(await editor.text()).toContain('Title\nAm F C  *2\n');
});

test('a count that does not fit goes to the next row, and nothing lies over it', async ({ editor, page }) => {
  const perRow = await page.evaluate(() => Math.floor((document.querySelector('#sheet textarea')!.clientWidth - 12) / (document.querySelector('.probe')?.clientWidth || 9.63)));
  await editor.keys('Title', 'Enter', 'Tab', 'Am '.repeat(Math.floor(perRow / 3)).trim());
  await editor.headerButton('Repeat more').click();
  await editor.keys('Enter', 'words');
  const [line, times, next] = await Promise.all([editor.line(1), page.locator('.times'), editor.line(2)].map((part) => part.boundingBox()));
  expect(times!.height).toBe(line!.height);
  expect(next!.y).toBeGreaterThanOrEqual(times!.y + times!.height - 1);
  expect(times!.height).toBeGreaterThan(40);
});

test('after a chord line comes another one, without suggestions, until words are typed', async ({ editor, page }) => {
  await editor.keys('Title', 'Enter', 'Tab');
  await expect(editor.line(1)).toHaveAttribute('placeholder', '');
  await editor.keys('am f', 'Enter');
  await expect(editor.line(2)).toHaveClass(/chords/);
  await expect(editor.line(2)).toHaveAttribute('placeholder', '');
  await editor.keys('c  gsus2', 'Enter', 'a d', 'Enter', 'Enter', 'x244xx e *2', 'Enter');
  await expect(editor.line(6)).toHaveClass(/chords/);
  await editor.keys('a big dream goes', 'Enter');
  await expect(editor.line(6)).toHaveClass(/text/);
  await expect(editor.line(7)).toHaveClass(/text/);
  await editor.keys('em b', 'Enter', 'chorus *2', 'Enter', 'am', 'Enter', 'tab', 'Enter', '5');
  const song = `Title
Am F
C  Gsus2
A D

x244xx E  *2
a big dream goes
Em B

[Chorus *2]
Am
e|---|
B|---|
G|-5-|
D|---|
A|---|
E|---|`;
  expect(await editor.text()).toBe(song);
  await page.reload();
  expect(await editor.text()).toBe(song);
});

test('a chord line begun by mistake goes away with one Backspace', async ({ editor }) => {
  await editor.keys('Title', 'Enter', 'Tab', 'am f', 'Enter', 'Backspace', ' c');
  await expect(editor.lines).toHaveCount(2);
  await expect(editor.line(1)).toHaveValue('Am F C');
  await editor.keys('Enter');
  await editor.headerButton('Text').click();
  await editor.keys('a b');
  await expect(editor.line(2)).toHaveValue('a b');
});

test('words that begin like a chord are left as they were typed, and Undo goes back to chords', async ({ editor }) => {
  await editor.keys('Title', 'Enter', 'Tab', 'am', 'Enter', 'good');
  await expect(editor.line(2)).toHaveClass(/chords/);
  await editor.keys(' day');
  await expect(editor.line(2)).toHaveClass(/text/);
  await expect(editor.line(2)).toHaveValue('good day');
  await editor.headerButton('Undo').click();
  await editor.headerButton('Undo').click();
  await expect(editor.line(2)).toHaveValue('');
  await expect(editor.line(2)).toHaveClass(/chords/);
});
