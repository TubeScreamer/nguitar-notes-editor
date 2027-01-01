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

## Install on a Mac

1. Install [Google Chrome](https://www.google.com/chrome) if you don't have it, and open it once.
2. Open **Terminal**: press Cmd and Space, type `terminal`, press Enter.
3. Copy this line into the Terminal window and press Enter:

   ```bash
   curl -fsSL https://github.com/TubeScreamer/nguitar-notes-editor/releases/latest/download/install.sh | bash
   ```

   It is done when it says `Installed.` It asks for no password.
4. Press Cmd and Space, type `nguitar notes`, press Enter. The editor opens as a tab in your Chrome.

The app is in the **Applications** folder, so Raycast and other launchers find it too. Drag it to the Dock to keep it at hand. If your account may not write to that folder, the installer uses the Applications folder of your home folder and tells you so.

Raycast does not show it? Open Raycast's **Settings, Applications** and check that the folder the installer named is under **Search Scopes**.

If the app does not open, open the same page straight in Chrome with this line, and report what you saw:

```bash
open -a "Google Chrome" ~/Library/Application\ Support/nguitar-notes/nguitar-notes.html
```

## Install on Linux

You need [Google Chrome](https://www.google.com/chrome). Run this in a terminal:

```bash
curl -fsSL https://github.com/TubeScreamer/nguitar-notes-editor/releases/latest/download/install.sh | bash
```

Then open **nguitar notes** like any other application. It opens as a tab in Chrome.

## Update

Run the same line again. Your songs stay as they are. Reload the editor if it was open.

## Your songs

The editor works without an internet connection. Every change is kept in Chrome on that computer. Use **File, Save Session As** for a lasting copy; clearing Chrome's browsing data removes what was not saved to a file.

To move a song to another computer, save it as a session, copy the `.gnotes` file there, and open it with **File, Load Session**.

## Remove

Save the songs you want to keep as sessions first. Then delete:

- on a Mac: `nguitar notes` in the Applications folder, and `~/Library/Application Support/nguitar-notes`
- on Linux: `~/.local/share/nguitar-notes` and `~/.local/share/applications/nguitar-notes.desktop`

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
