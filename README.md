# nguitar notes

An offline editor for guitar notes. Write lyrics, chords and tabs with a guitar in your lap, then paste the song into Google Docs, where it stays in line on any device.

```text
[Intro]
   Riff
   Am            F
           ~~~   P.M.|
e|-------------|--------|| x4
B|-------------|--------||
G|-----5h7-7b9-|-------:||
D|-5/7---------|-7-7-7-:||
A|-------------|-7-7-7--||
E|-------------|-5-5-5--||
```

## Install or update

You need Google Chrome on Linux or macOS. Run this in a terminal:

```bash
curl -fsSL https://github.com/TubeScreamer/nguitar-notes-editor/releases/latest/download/install.sh | bash
```

Then open **nguitar notes** like any other application. The same command updates it. Your songs stay as they are.

It works without an internet connection. Every change is kept in Chrome on your computer. Use **File, Save Session As** for a lasting copy; clearing Chrome's browsing data removes what was not saved to a file.

To remove the editor, delete these:

- Linux: `~/.local/share/nguitar-notes` and `~/.local/share/applications/nguitar-notes.desktop`
- macOS: `~/Applications/nguitar notes.app` and `~/Library/Application Support/nguitar-notes`

## Change it

You need Node.js 20.19 or newer, and Chrome for the tests.

```bash
npm install
npm run dev
```

`npm run dev` opens the editor and reloads it after every change. It keeps its own song, apart from the installed editor.

| Command | What it does |
|---|---|
| `npm test` | All checks below, one after another |
| `npm run check` | Finds mistakes in types |
| `npm run build` | Writes the finished page to `dist` |
| `npm run test:logic` | Tests chords, tabs, sessions and the Google Docs text, without a browser |
| `npm run test:browser` | Tests the finished page in Chrome |
| `npm run test:install` | Installs into temporary folders |
| `bash install.sh dist` | Installs the page you just built |

Where things are:

- `src/core` holds the rules for chords, tabs, sessions and output. It knows nothing about the page.
- `src/app` draws the page and handles keys, mouse, clipboard and files.
- `tests/sessions` holds session files of earlier versions. They must always open, so never change them.

Every change goes through a pull request. GitHub runs all checks on Linux and macOS and only lets it in when they pass.

To publish a version, raise `version` in `package.json`, then tag it, for example `v1.1.0`.
