import { readFileSync } from 'node:fs';
import { PAGE, expect, test } from './editor';

test('the built page opens from the disk without a network and shows the example', async ({ page, context }) => {
  await context.setOffline(true);
  await page.goto(PAGE);
  await expect(page.locator('.line.title')).toHaveValue('Example song');
  await expect(page.locator('.tab')).toContainText('5h7');
  await expect(page).toHaveTitle('nguitar notes');
});

test('the built page needs no other file', () => {
  const html = readFileSync('dist/nguitar-notes.html', 'utf8');
  const loaded = [...html.matchAll(/<(?:script|link|img)\b[^>]*?\b(?:src|href)="([^"]*)"/g)].map((match) => match[1]);
  expect(loaded.filter((address) => !address.startsWith('data:'))).toEqual([]);
});

test('the name, the blue pick with the white N, and the tab icon are there', async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.locator('.brand')).toHaveText('nguitar notes');
  const [pick, letter] = await page.locator('.brand path').all();
  await expect(pick).toHaveAttribute('fill', '#1f5f8b');
  await expect(letter).toHaveAttribute('stroke', '#fff');
  const icon = decodeURIComponent((await page.locator('link[rel=icon]').getAttribute('href'))!);
  expect(icon).toContain((await pick.getAttribute('d'))!);
});
