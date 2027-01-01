import { expect, test } from './editor';

test('the header keeps its height whatever is being edited', async ({ editor, page }) => {
  await editor.keys('Title');
  const heights: Record<string, number> = {};
  const measure = async (what: string) => (heights[what] = (await page.locator('header').boundingBox())!.height);
  await measure('title');
  await editor.keys('Enter', 'words');
  await measure('text');
  await editor.keys('Enter', 'am f', 'Enter', 'tab', 'Enter', '5');
  await measure('tab');
  await editor.keys('Shift+ArrowUp');
  await measure('notes selected');
  await editor.keys('ControlOrMeta+a');
  await measure('lines selected');
  await editor.keys('ArrowUp');
  await editor.line(2).click();
  await measure('chords');
  expect(new Set(Object.values(heights)).size, JSON.stringify(heights)).toBe(1);
});

test('buttons that do not apply are dimmed and do nothing', async ({ editor }) => {
  await expect(editor.headerButton('Undo')).toBeDisabled();
  await editor.keys('Title', 'Enter', 'words');
  await editor.headerButton('Redo').click({ force: true });
  await editor.keys('!');
  await expect(editor.line(1)).toHaveValue('words!');
  await editor.keys('ControlOrMeta+a');
  await expect(editor.headerButton('Tab')).toBeDisabled();
});

test('the line type follows the cursor, and Repeat is only there for what can be repeated', async ({ editor, page }) => {
  const repeat = page.locator('#repeat');
  await expect(repeat).toBeHidden();
  await editor.keys('Title', 'Enter', 'am f', 'Enter', 'words');
  await expect(editor.headerButton('Text')).toHaveAttribute('aria-pressed', 'true');
  await expect(repeat).toBeHidden();
  await editor.keys('ArrowUp');
  await expect(editor.headerButton('Chords')).toHaveAttribute('aria-pressed', 'true');
  await expect(repeat).toBeVisible();
  await editor.keys('ArrowDown', 'Enter', 'chorus', 'Enter', 'tab', 'Enter');
  await expect(repeat).toBeVisible();
  await editor.keys('ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp');
  await expect(editor.headerButton('Part')).toHaveAttribute('aria-pressed', 'true');
  await expect(repeat).toBeVisible();
  await editor.keys('ControlOrMeta+a');
  await expect(repeat).toBeHidden();
});

test('the part menu works with arrow keys, and Escape leaves the cursor where it was', async ({ editor, page }) => {
  await editor.keys('Title', 'Enter', 'words', 'ArrowLeft', 'ArrowLeft');
  await editor.headerButton('Part').click();
  await expect(page.locator('#part-menu')).toBeVisible();
  await editor.keys('ArrowDown', 'ArrowDown');
  await expect(page.getByRole('menuitem', { name: 'Verse' })).toBeFocused();
  await editor.keys('Escape');
  await expect(page.locator('#part-menu')).toBeHidden();
  await editor.keys('X');
  await expect(editor.line(1)).toHaveValue('worXds');
  await editor.headerButton('Part').click();
  await editor.keys('ArrowUp', 'ArrowUp', 'Enter');
  await expect(editor.line(2)).toHaveValue('Outro');
  await editor.keys('the end');
  await expect(editor.line(3)).toHaveValue('the end');
});

test('pointing at a button that shows only a sign gives its name', async ({ editor, page }) => {
  await editor.keys('Title', 'Enter', 'tab', 'Enter');
  await editor.tool('Pitch shift').hover();
  await expect(page.locator('#tip')).toHaveText('Pitch shift');
  await editor.tool('Bend').hover();
  await expect(page.locator('#tip')).toHaveText('Bendb');
  await editor.line(1).hover();
  await expect(page.locator('#tip')).toBeHidden();
});

test('the shortcuts panel follows the cursor and can be closed', async ({ editor, page }) => {
  await expect(page.locator('aside')).toContainText('The first line is the song title.');
  await editor.keys('Title', 'Enter', 'tab', 'Enter');
  await expect(page.locator('aside')).toContainText('1 then 2 gives fret 12');
  await editor.headerButton('Shortcuts').click();
  await expect(page.locator('aside')).toBeHidden();
  await page.reload();
  await expect(page.locator('aside')).toBeHidden();
});

for (const width of [1000, 1280, 1440])
  test(`everything fits at ${width} pixels, and text is easy to read`, async ({ editor, page }) => {
    await page.setViewportSize({ width, height: 860 });
    await editor.keys('Title', 'Enter', 'tab', 'Enter', '5');
    const tooWide = () => page.evaluate(() => [...document.querySelectorAll('.file-row, .tool-row')].filter((row) => row.scrollWidth > row.clientWidth).map((row) => row.id || row.className));
    expect(await tooWide()).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(await faintTexts(page)).toEqual([]);
  });

/** Texts with a contrast below 4.5 to 1 against what is behind them. */
function faintTexts(page: import('@playwright/test').Page): Promise<string[]> {
  return page.evaluate(() => {
    const paint = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const light = (color: string) => {
      paint.fillStyle = color;
      paint.fillRect(0, 0, 1, 1);
      const [r, g, b] = [...paint.getImageData(0, 0, 1, 1).data].map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const behind = (element: Element | null): string => {
      const color = element ? getComputedStyle(element).backgroundColor : '#fff';
      return color === 'rgba(0, 0, 0, 0)' ? behind(element!.parentElement) : color;
    };
    return [...document.querySelectorAll<HTMLElement>('header *, aside *, .under, .under *, .lane-name')]
      .filter((element) => element.offsetWidth && !element.closest(':disabled, .off') && [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent!.trim()))
      .filter((element) => {
        const [a, b] = [light(getComputedStyle(element).color), light(behind(element))].sort((x, y) => y - x);
        return (a + 0.05) / (b + 0.05) < 4.5;
      })
      .map((element) => element.textContent!.trim());
  });
}
