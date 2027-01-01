import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import about from './package.json' with { type: 'json' };

// Chrome does not load separate script files for a page opened from the disk,
// so the build puts everything into one page.
export default defineConfig({
  plugins: [
    { name: 'version', transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'version', content: about.version }, injectTo: 'head' }] },
    viteSingleFile(),
  ],
  build: {
    target: 'chrome120',
    rollupOptions: { input: 'nguitar-notes.html' },
  },
  server: { open: '/nguitar-notes.html' },
});
