import { defineConfig } from '@playwright/test';

export default defineConfig({
  forbidOnly: !!process.env.CI,
  retries: 0,
  fullyParallel: true,
  // on macOS all browsers share one clipboard
  workers: process.platform === 'darwin' ? 1 : undefined,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  projects: [
    { name: 'logic', testDir: 'tests/logic' },
    {
      name: 'browser',
      testDir: 'tests/browser',
      // The installed Chrome is what the editor is used in.
      use: { channel: 'chrome', viewport: { width: 1280, height: 860 }, trace: 'retain-on-failure' },
    },
  ],
});
