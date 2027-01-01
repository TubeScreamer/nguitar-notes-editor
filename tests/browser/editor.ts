import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test as base, expect, type Locator, type Page } from '@playwright/test';

/** The built page, opened from the disk as the owner opens it. */
export const PAGE = pathToFileURL(resolve('dist/nguitar-notes.html')).href;

export class Editor {
  readonly page: Page;
  readonly lines: Locator;

  constructor(page: Page) {
    this.page = page;
    this.lines = page.locator('#sheet > [data-index]');
  }

  /** Opens an empty song with the cursor in the title. */
  async open(): Promise<void> {
    await this.page.goto(PAGE);
    await this.newSong();
  }

  async newSong(): Promise<void> {
    await this.choose('File', 'New song');
    await expect(this.lines).toHaveCount(1);
  }

  async choose(menu: 'File' | 'Part', item: string): Promise<void> {
    await this.page.locator('header').getByRole('button', { name: menu, exact: true }).click();
    await this.page.getByRole('menuitem', { name: new RegExp(`^${item}`) }).first().click();
  }

  /** Presses keys one after another. Names such as Enter stand between spaces, other words are typed letter by letter. */
  async keys(...parts: string[]): Promise<void> {
    const named = /^((Shift|Control|Alt|ControlOrMeta)\+.+|Enter|Tab|Escape|Backspace|Delete|Space|Home|End|Arrow\w+)$/;
    for (const part of parts)
      if (named.test(part)) await this.page.keyboard.press(part);
      else for (const key of part) await this.page.keyboard.press(key === ' ' ? 'Space' : key);
  }

  line(index: number): Locator {
    return this.lines.nth(index);
  }

  /** Puts the cursor at the end of a line. The End key does that only on some systems. */
  async clickEnd(index: number): Promise<void> {
    const { width, height } = (await this.line(index).boundingBox())!;
    await this.line(index).click({ position: { x: width - 8, y: height / 2 } });
  }

  tool(name: string): Locator {
    return this.page.locator('#tool-row').getByRole('button', { name, exact: true });
  }

  headerButton(name: string): Locator {
    return this.page.locator('header').getByRole('button', { name, exact: true });
  }

  /** The song as plain text, exactly as it would be pasted into another program. */
  async text(): Promise<string> {
    return (await this.copied(() => this.headerButton('Copy for Google Docs').click())).text;
  }

  /** What an action puts on the clipboard. */
  async copied(action: () => Promise<unknown>): Promise<{ text: string; html: string }> {
    await this.page.evaluate(() => {
      const note = (event: ClipboardEvent) => {
        const data = event.clipboardData!;
        Object.assign(window, { copied: { text: data.getData('text/plain'), html: data.getData('text/html') } });
      };
      Object.assign(window, { copied: { text: '', html: '' } });
      for (const type of ['copy', 'cut'] as const) window.addEventListener(type, note, { once: true });
    });
    await action();
    return this.page.evaluate(() => (window as unknown as { copied: { text: string; html: string } }).copied);
  }

  /** One string of a tab as shown, without the dashes that only fill the row. */
  async string(index: number, name = 'G'): Promise<string> {
    const rows = await this.line(index).locator('.string').allTextContents();
    return rows.filter((row) => row.startsWith(`${name}|`)).join('\n');
  }
}

export const test = base.extend<{ editor: Editor; problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('pageerror', (error) => problems.push(String(error)));
      page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
      await use(problems);
      expect(problems, 'errors on the page').toEqual([]);
    },
    { auto: true },
  ],
  editor: async ({ page }, use) => {
    const editor = new Editor(page);
    await editor.open();
    await use(editor);
  },
});
export { expect };
