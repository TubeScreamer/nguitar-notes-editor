---
title: Guitar Notes Editor - Plan
type: feat
date: 2027-01-01
topic: guitar-notes-editor
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-brainstorm
execution: code
---

# Guitar Notes Editor - Plan

## Goal Capsule

- **Objective:** A guitarist working out a song at home can write its text, chords and tabs as fast as they figure them out, and read the result in Google Docs on any device.
- **Means:** A page built from small TypeScript modules into a single file that Chrome opens from the disk (KTD1, KTD3).
- **Product authority:** The repository owner, who is also the only user. This document decides what the editor does; the rough version it came from is a reference for look and keys.
- **Execution profile:** One pull request for the whole first version. The implementing agent builds and verifies it; the owner merges.
- **Stop conditions:** Stop and ask if a requirement cannot be met in Chrome from a local file, or if a change would make existing session files unreadable.
- **Open blockers:** None for building. U10 waits until the owner connects the laptop to the TubeScreamer account.

---

## Product Contract

### Summary

An offline editor that opens in Chrome on Linux and macOS and holds one song at a time.
The title, parts, text, chords and six-string tabs share one page, and one button copies the song to Google Docs.
The code lives in a public GitHub repository where automated tests check every change.

### Problem Frame

The owner learns songs by ear with a guitar in their lap and writes down chords, solos and song parts while figuring them out.
In a plain editor or in Google Docs they have to draw the empty tab by hand, and the strings go out of line as soon as a note is inserted.
Bends, slides and pull-offs are hard to express there.
Moving between title, text, chords and tab interrupts the playing each time; the owner calls it the most inconvenient thing in the world.

The notes are written on a laptop at home.
At rehearsal they are read, and sometimes edited, in Google Docs on a phone, tablet or laptop.
No tool the owner tried covered both halves.

### Key Decisions

- **The editor is a page that opens in Chrome** (session-settled: user-directed — chosen over an installed desktop app: no separate Mac and Linux builds to maintain). It may consist of several files. Governs R34, R35.
- **The technology must suit small changes.** The owner expects to add features and fix bugs after using the editor for a while, and left the choice of technology to planning. Governs R36, R39.
- **Tabs are typed into a grid** (session-settled: user-directed — chosen over a typed shorthand: the shorthand was not clear when tried). Governs R10, R12.
- **Vibrato and other effects sit above the note** (session-settled: user-directed — chosen over writing them inside the string). Governs R11, R15.
- **The owner sets the tab width** (session-settled: user-directed — chosen over rows kept short enough for a phone: solos are learned at the computer). Governs R18.
- **Repeat is only a count, written with `*` everywhere** (session-settled: user-directed after using 1.0.1 and 1.1.0 — replaces the repeat sign `:||` and then `4 times`, which the owner did not like; chosen over `x4`, because x belongs to shapes such as `x244xx` and to muted notes). Governs R5, R19, R20.
- **Enter after a chord line starts another chord line** (session-settled: user-directed after using 1.1.0 — the owner usually writes several lines of chords in a row). Only chords do this. Governs R49.
- **The editor updates itself from its File menu** (session-settled: user-directed after the first use of 1.0.1 — chosen over running the install line again: the owner does not want to leave the browser for it). Governs R35, R48.
- **Controls are grouped in one calm header** (session-settled: user-directed — chosen over rows of equal buttons: those looked chaotic and unprofessional). Governs R41, R42, R43, R44.
- **Google Docs copy is the only text output** (session-settled: user-directed — chosen over an extra text file: the copy is enough). Governs R31.
- **The repository is public** (session-settled: user-directed — chosen over private: a free account can block failing changes only in a public repository). Governs R37, R39.
- **Commits use GitHub's no-reply address** (session-settled: user-directed — chosen over the work address set on the laptop: a public project shows it to everyone). Governs R38.
- **The real editor is written fresh.** The rough version was built to try ideas and has no tests; its look and keys carry over, its code does not have to.

### Requirements

**Lines and switching**

- R1. The first line is always the song title and has its own style.
- R2. The editor recognises a line's type from what is typed: chord names alone make a chord line, a part name makes a part heading, and `tab` followed by Enter starts a tab.
- R3. On an empty line the Tab key switches between text, chords, tab and part; on a line with content it only moves ahead and never changes the type.
- R4. A type the owner sets by hand stays, including after copying, pasting, saving and loading.
- R5. Part headings (Intro, Verse, Pre-Chorus, Chorus, Bridge, Solo, Interlude, Outro) have their own style and can carry a number and a repeat count, such as `Verse 2` or `Chorus *2`. A typed `x2` becomes `*2`.

**Chords**

- R6. Anything typed as a chord is corrected to standard naming: a capital root letter followed by the rest, so `am` becomes `Am` and `gSUS2` becomes `Gsus2`.
- R7. Chord shapes such as `x3555x` and `x-10-12-12-11-x` count as chords.
- R8. Inserting or changing one chord leaves the other chords on the line above their words.
- R9. A word on a chord line that is not a chord is pointed out and left as typed.

**Tabs**

- R10. A tab always shows six aligned strings, and nothing the owner types can push them out of line.
- R11. Above the strings are three rows, from top to bottom: text, chords, effects.
- R12. Frets typed one after another sit next to each other and never overwrite. Two digits join into one fret only when the result is 24 or lower and the first digit is 1 or 2.
- R13. Several notes can be stacked in one column for power chords and full chords.
- R14. A note can carry hammer-on, pull-off, slide up, slide down, bend, release and mute, typed as `h`, `p`, `/`, `\`, `b`, `r` and `x`.
- R15. The effects row offers vibrato (`~`), palm mute (`P.M.`), artificial harmonic (`A.H.`), natural harmonic (`N.H.`), pitch shift (`P.S.`), tap (`T`) and `let ring`, and accepts any other typed text.
- R16. Vibrato, palm mute, pitch shift and let ring applied to several notes stretch across those notes.
- R17. A fretboard shows the current note and adds a note when clicked. It can be hidden.
- R18. The owner sets each tab's width by dragging its edge, with buttons, or as one long line without a limit. Changing the width loses no notes, and a new tab starts with the last width used.
- R19. There is no repeat sign. In a song from an earlier version, a sign at the end of a tab or chord line becomes a count, and one in the middle a bar line.
- R20. The Repeat buttons give a count to a chord line, a tab or a part. It is written `*4`: behind a chord line neither bold nor coloured, behind a tab, and in a part heading. On a chord line `*4` can also be typed at the end; `x4` is never read as a count there.
- R21. The tuning can be standard, Drop D, half step down, Open G or DADGAD. Changing it renames the strings and leaves the fret numbers as they are.

**Selecting and copying inside the song**

- R22. The owner can select and then copy, cut or paste whole lines, a box covering chords and the words under them, bars of a tab, or only some strings.
- R23. From a selection the owner can copy only the chords.
- R24. Ctrl or Cmd with A selects the whole song from anywhere in it.
- R25. Every change to the song can be undone.

**Sessions**

- R26. Save Session As writes the song, tuning, widths and repeats to a file the owner names. Ctrl or Cmd with S then saves to the same file.
- R27. Load Session opens a saved file with everything as it was.
- R28. Before unsaved work is replaced, the editor asks whether to save it first.
- R29. A file that is not a valid session is refused, and the open song stays.
- R30. Every change is kept automatically, so closing the tab or Chrome by mistake loses nothing and the song is there when the editor is opened again.

**Google Docs**

- R31. One action copies the whole song so that in Google Docs the title and parts are headings and chords, words and strings stay aligned.
- R32. The editor says so when a tab is wider than an upright Google Docs page.
- R33. A selection copied in the editor can be pasted into Google Docs with the same formatting.

**Installing and running**

- R34. The editor works without an internet connection, is hosted nowhere, and behaves the same in Chrome on Linux and macOS.
- R35. Installing takes one documented step on each system and needs no developer tools. The same step updates an existing installation, and so does R48.
- R36. A session saved by an earlier version opens in every later version.

**Project and quality**

- R37. The code lives in the public repository `TubeScreamer/nguitar-notes-editor`.
- R38. Commits in this repository use the account's GitHub no-reply address. The laptop's global setting is not changed.
- R39. Automated tests run for every change on Linux and macOS, and GitHub blocks a change whose tests fail.
- R40. Every requirement above that a test can check has at least one test, and a fixed bug gets a test that would have caught it.

**Look and controls**

- R41. The controls sit in a header that stays in view, with one row for the file and the Google Docs button, one for line type, repeat and tuning, and one for the current line or selection.
- R42. The header keeps its height while the owner works, and a control that does not apply is dimmed instead of removed from the first two rows. Repeat is the exception: it is only shown for what can be repeated.
- R43. New song, load and save are in a File menu, and the header shows the open file's name and whether the latest changes are in the file or only auto-saved.
- R44. A button that shows only a sign gives its name when pointed at.
- R45. The editor is called nguitar notes and its logo is a blue guitar pick with a white N, also used as the browser tab icon.

**Auto-save in practice**

- R46. When the editor is open in two tabs, both show the newest version of the song and neither overwrites the other's changes.
- R47. If the browser cannot keep the song, the header says so and points to saving to a file.
- R48. The File menu shows the version and updates to the latest one without a terminal, keeping the open song. An update that fails or does not start leaves the editor as it was. Nothing is downloaded unless the owner asks.
- R49. Enter on a chord line starts another chord line. It becomes text, as typed, once its first word shows that it holds no chords. An empty chord line shows no suggestion.
- R50. The tab the cursor is in has a small bar in its top right corner that copies, cuts or deletes the whole tab with the mouse. Undo brings a deleted tab back.
- R51. Two arrows in the same bar transpose the whole tab up or down by a half step: every fret, also inside techniques, and every chord name and fingering above it. Names get sharps, or flats where the tab already has flats only. A tab that would go below the open string or above fret 24 stays as it is and the editor says why.

### Key Flows

- F1. Work out a song
  - **Trigger:** The owner opens the editor with a guitar in their lap.
  - **Steps:** Type the title. Add a part. Type chords above words, or start a tab and enter notes. Add chords and effects above the notes. Mark repeats. Carry on with the next part.
  - **Outcome:** The song is written without drawing a tab by hand or leaving the keyboard to change the line type.
  - **Covered by:** R1 to R20
- F2. Stop and continue later
  - **Trigger:** The song is not finished, or needs a change weeks later.
  - **Steps:** Save Session As and name the file. Later, load the file, change the song and save with Ctrl or Cmd S.
  - **Outcome:** Everything is as it was left.
  - **Covered by:** R26 to R30, R36
- F3. Take the song to rehearsal
  - **Trigger:** The song is ready to play.
  - **Steps:** Copy the song, paste it into a Google Doc, and open the Doc on a phone, tablet or laptop.
  - **Outcome:** The song reads the same there, and further edits happen in Google Docs.
  - **Covered by:** R31 to R33
- F4. Improve the editor
  - **Trigger:** The owner notices a bug or wants a feature.
  - **Steps:** Describe it. The change is made with a test. The tests run on GitHub. The passing change is merged and installed.
  - **Outcome:** The editor improves and everything that worked before still works.
  - **Covered by:** R35 to R40

### Acceptance Examples

- AE1. **Covers R2, R6.** Given an empty line, when the owner types `am f c g` and presses Enter, then the line becomes a chord line reading `Am F C G`.
- AE2. **Covers R2.** Given an empty line, when the owner types `A man walks in`, then it stays a text line.
- AE3. **Covers R3.** Given a chord line with `Am`, when the owner presses the Tab key, then the cursor jumps ahead and the line is still a chord line.
- AE4. **Covers R12.** Given an empty tab, when the owner types `5` then `7`, then two notes appear next to each other. When they type `1` then `2`, then one note on fret 12 appears.
- AE5. **Covers R10, R14.** Given a tab with notes on several strings, when `7b9` is entered on one of them, then all six strings have the same length.
- AE6. **Covers R15, R16.** Given three selected notes, when the owner picks pitch shift, then `P.S.` appears above the first and a line runs to the last.
- AE7. **Covers R18.** Given a tab 68 characters wide, when the owner narrows it to 36, then the notes continue on more rows in the same order.
- AE8. **Covers R19, R20.** Given a tab, when the owner sets the count to 4, then every string ends with a double line, the two middle strings have the colon, and `x4` follows the top string. When a sign is already at the end, no second sign is added.
- AE9. **Covers R4, R22.** Given a line reading `A` that the owner set to text, when it is copied and pasted, then the copy is still text.
- AE10. **Covers R24.** Given the cursor inside a tab, when the owner presses Ctrl or Cmd A, then the whole song is selected, not only the tab.
- AE11. **Covers R26.** Given the cursor in the middle of a line, when the owner saves with the button and goes on typing, then the letters appear where the cursor was.
- AE12. **Covers R28.** Given a song with unsaved changes, when the owner loads another session and cancels the question, then the song is unchanged.
- AE13. **Covers R29.** Given an open song, when the owner loads a damaged or unrelated file, then a message names the file and the song is unchanged.
- AE14. **Covers R31, R32.** Given a tab at the default width with a repeat count, when it is pasted into an upright Google Doc, then no string wraps.

- AE15. **Covers R30.** Given a half-typed line in a song that was never saved to a file, when the owner closes the tab and opens the editor again, then the half-typed line is there.
- AE16. **Covers R46.** Given the song open in two tabs, when the owner adds a word in the second and then one in the first, then both words are in the song.

### Success Criteria

- The owner writes a complete real song, including a solo, without going back to a plain editor.
- The owner uses the pasted song at a rehearsal without repairing it first.
- A small change request reaches the installed editor without breaking anything listed above.

### Scope Boundaries

**Deferred for later**

- A list of songs inside the editor. Each song is its own file.
- A sign for where a repeat starts.

**Outside this product**

- Rhythm notation, bass, and guitars with seven or eight strings. The owner plays six strings.
- Pictures. They are added in Google Docs.
- Hosting, sharing and editing at rehearsal inside this editor.
- Exporting a text file.

### Dependencies / Assumptions

- The owner has Chrome on each laptop. In Firefox and Safari a saved session goes to the downloads folder, because those browsers offer no save dialog to a page.
- Auto-saved work lives in Chrome on that laptop. Clearing Chrome's browsing data removes it, and a crash or power cut can lose the last few seconds. A session file is the lasting copy.
- An upright Google Docs page fits about 68 characters. This is calculated from Courier New at 11 points and has not been measured in a Doc.
- The owner pasted a song into Google Docs from the rough version and found it fine. Automated tests cannot check that, so it stays a manual check.
- How a pasted song reads on a phone has not been checked.

### Sources / Research

- Rough version and its decision record, machine-local and best effort: `/tmp/compound-engineering-1000/ce-prototype/2027-01-01-guitar-notes-editor/`, with `decisions.md` and the screen `01-entry-and-switching/screens/002-one-editor.html`. The owner tried this screen; the repeat sign, pitch shift and the header were changed after that. If the folder is missing, that does not block the work, and the requirements above win wherever the two differ.

---

## Planning Contract

**Product Contract preservation:** Product Contract unchanged. Its two deferred questions are answered by KTD4 and KTD8 and were removed.

### Key Technical Decisions

- KTD1. **The build produces one HTML file.** Chrome refuses to load separate module files from the disk, so scripts and styles are inlined. Vite with `vite-plugin-singlefile` does this and also serves the page during development.
- KTD2. **No user interface framework.** The editor controls the caret, selection and clipboard directly, and a framework's re-rendering works against that. It also leaves nothing at run time to keep up to date.
- KTD3. **Music logic is separate from the screen.** `src/core/` holds plain functions on plain data with no access to the page; `src/app/` draws and handles input. A change request then usually touches one module and its test.
- KTD4. **Playwright Test is the only test tool.** It runs the logic tests without a browser and the browser tests in installed Chrome against the built file opened from the disk, which is what the owner runs. Vitest was the alternative for logic tests; its current version needs a newer Node than the laptop has. Chrome's own save and load dialogs are replaced in tests by stand-ins. Chrome gives a page opened from the disk no file handle without a dialog, so the file tests serve the built page under a local address, where the browser's private storage hands out real handles. The download and file-input paths used by other browsers are tested for real.
- KTD5. **The session format stays version 1, identical to the rough version's.** The owner already has files in it. The reader checks the version first and validates every field, because tab cells are drawn as markup. Governs how R27, R29 and R36 are met.
- KTD6. **Auto-save uses the browser's local storage, written on every change, in the session format of KTD5.** It is read by the same reader, so an update cannot misread it; text that cannot be read is moved aside and reported before anything new is written. Tabs follow each other through the browser's storage event. All pages opened from the disk share one storage area in Chrome, so a page run from the build folder uses its own key and never touches the installed editor's song.
- KTD10. **The chosen file is remembered in the browser's database under an id that auto-save also carries.** Saving then goes to the same file after reopening, once Chrome has asked for permission. A tab whose id does not match the remembered file asks for a name, so two tabs can never write one song into the other's file.
- KTD7. **Copying writes both formatted and plain text from the browser's copy event.** This works for a page opened from the disk without asking for permission.
- KTD8. **Installing is one shell script.** It downloads the latest released page, or uses the one next to it, puts it in a per-user folder, and adds a launcher that opens it in its own Chrome window: a desktop entry on Linux, a small app bundle in the user's Applications folder on macOS. Running it again replaces the page in place, so auto-saved work stays.
- KTD9. **GitHub Actions runs type check, build and all tests on Ubuntu and macOS.** A branch rule on `main` requires both. Publishing a version tag attaches the page and the install script to a release.

### High-Level Technical Design

```mermaid
flowchart TB
  subgraph core [src/core - plain functions, no page access]
    chords[chords and parts]
    tab[tab layout and editing]
    session[session format]
    output[Google Docs output]
  end
  subgraph app [src/app - the page]
    store[song state and undo]
    autosave[auto-save]
    sheet[lines and tab grid]
    header[header, menus, shortcuts]
    files[save and load]
    clip[selecting and clipboard]
  end
  sheet --> store
  header --> store
  files --> store
  clip --> store
  sheet --> chords
  sheet --> tab
  clip --> output
  store --> autosave
  autosave --> session
  files --> session
  output --> tab
  session --> tab
```

How a song moves between its three resting places:

```mermaid
stateDiagram-v2
  [*] --> AutoSaved: type anything
  AutoSaved --> AutoSaved: every change
  AutoSaved --> SavedToFile: Save Session
  SavedToFile --> AutoSaved: next change
  AutoSaved --> AskFirst: New, Load or Example
  AskFirst --> SavedToFile: Save first
  AskFirst --> AutoSaved: Cancel
  AskFirst --> [*]: Replace without saving
```

### Assumptions

- The owner's installed Chrome is recent enough for the menu and file features used. Chrome 158 is on the Linux laptop.
- The macOS parts are checked only by GitHub's macOS machines, because no Mac is available during the build.

---

## Output Structure

```text
.github/workflows/   ci.yml, release.yml
docs/plans/          this plan
src/core/            chords, parts, tab, song, session, output
src/app/             state, sheet, tab view, header, clipboard, files, help, styles
tests/logic/         tests of src/core
tests/browser/       tests of the built page in Chrome
tests/sessions/      session files that must always open
install.sh
README.md
```

---

## Implementation Units

### U1. Project skeleton

- **Goal:** An empty page builds into one file, opens from the disk, and is checked by one test of each kind.
- **Requirements:** R34, R39, R40
- **Dependencies:** none
- **Files:** `package.json`, `tsconfig.json`, `vite.config.ts`, `playwright.config.ts`, `index.html`, `src/app/main.ts`, `.gitignore`, `.github/workflows/ci.yml`, `tests/browser/opens.spec.ts`
- **Approach:** Two Playwright projects, logic and browser. The browser project uses installed Chrome and the built file. CI runs the same commands on both systems.
- **Execution note:** Mostly setup; prove it by building and opening the page.
- **Test scenarios:**
  - The built file opens from the disk with the network off, shows the editor, and logs no errors.
  - The built file contains no reference to another file or to a web address it loads from.
- **Verification:** One command each for type check, build and tests, all passing from a fresh checkout.

### U2. Chords, parts and line types

- **Goal:** Typed text is recognised and corrected.
- **Requirements:** R1, R2, R4, R5, R6, R7, R8, R9, R19, R20
- **Dependencies:** U1
- **Files:** `src/core/chords.ts`, `src/core/parts.ts`, `src/core/song.ts`, `tests/logic/chords.spec.ts`, `tests/logic/song.spec.ts`
- **Execution note:** Test-first, from the behaviour of the rough version.
- **Test scenarios:**
  - Covers AE1. `am f c g` is corrected to `Am F C G` and is a chord line.
  - Covers AE2. `A man walks in` and other lyric lines starting with chord letters stay text.
  - `d#`, `gSUS2`, `cM7`, `emin7`, `f#m7b5/c#` become `D#`, `Gsus2`, `Cmaj7`, `Em7`, `F#m7b5/C#`.
  - `x3555x` and `x-10-12-12-11-x` are chords; `3555` is not.
  - Correcting a chord to a longer name keeps the next chords in their columns when there is room.
  - `verse 2`, `pre chorus` and `CHORUS x2` become `Verse 2`, `Pre-Chorus` and `Chorus x2`.
  - `Am F` with a count of 4 reads `Am F  *4`; setting its count to 1 removes it.
  - A line set to text by hand stays text when it reads `A`.
  - A word on a chord line that is not a chord is reported and left as typed.
- **Verification:** All scenarios pass without a browser.

### U3. Tab layout and editing

- **Goal:** A tab is always six aligned strings, whatever is typed.
- **Requirements:** R10 to R16, R18 to R22
- **Dependencies:** U2
- **Files:** `src/core/tab.ts`, `src/core/tab-edit.ts`, `src/core/tunings.ts`, `tests/logic/tab.spec.ts`, `tests/logic/tab-edit.spec.ts`
- **Execution note:** Test-first. Keep a generated check over many tab shapes, widths and counts.
- **Test scenarios:**
  - Covers AE4. `5` `7` gives two notes, `1` `2` gives fret 12, `2` `7` gives two notes, `0` `5` gives two notes.
  - Covers AE5. `7b9` on one string leaves all six strings the same length.
  - Covers AE7. Narrowing from 68 to 36 keeps every note in order on more rows.
  - Covers AE8. A count of 4 ends the strings with the sign and `x4`; a sign already at the end is not doubled.
  - Covers AE6. Pitch shift on three notes runs from the first to the last; vibrato fills the same range.
  - A long chord name above a short note widens that column instead of touching the next chord.
  - A technique without a fret before it is refused and changes nothing.
  - Cutting, copying and pasting notes, whole bars and single strings; pasting over existing notes makes room first.
  - Covers AE14. At the default width of 68, a tab with chords, effects and a count has no line longer than 68 characters.
  - Changing the tuning renames the strings, keeps them aligned, and leaves every fret as it was.
  - For generated tabs at widths 24 to 68 and counts 1, 4 and 12, no row is wider than the chosen width and all strings match in length.
- **Verification:** All scenarios pass without a browser.

### U4. Session format and Google Docs output

- **Goal:** A song can be written to and read from a file, and turned into formatted and plain text.
- **Requirements:** R26, R27, R29, R31, R33, R36
- **Dependencies:** U3
- **Files:** `src/core/session.ts`, `src/core/output.ts`, `tests/logic/session.spec.ts`, `tests/logic/output.spec.ts`, `tests/sessions/v1-rough.gnotes`
- **Approach:** KTD5. Keep one real file per released format version in `tests/sessions/` and never edit it.
- **Test scenarios:**
  - A song with every line type, tuning, width, count and hand-set type is equal after writing and reading.
  - The stored version 1 file opens with the expected text.
  - Covers AE13. Text that is not a session, a newer version, an unknown tuning, five strings, and markup in a fret are each refused.
  - The title is a first-level heading, parts are second-level headings, and chord and tab lines use a fixed-width font with spaces that do not collapse.
  - Markup characters in lyrics come out as text.
- **Verification:** All scenarios pass without a browser.

### U5. The editor sheet

- **Goal:** A song can be typed from start to end with the keyboard.
- **Requirements:** R1 to R21, R25, R32
- **Dependencies:** U4
- **Files:** `src/app/state.ts`, `src/app/sheet.ts`, `src/app/tab-view.ts`, `src/app/fretboard.ts`, `src/app/styles.css`, `tests/browser/lines.spec.ts`, `tests/browser/tab.spec.ts`
- **Approach:** Lines are text areas, tabs are drawn grids. All changes go through the state module, which records undo and triggers auto-save.
- **Test scenarios:**
  - Covers F1. Title, part, chords over words, a tab with notes, effects and a count, typed with real keys only.
  - Covers AE3. The Tab key on a chord line moves ahead and keeps the type; on an empty line it changes the type.
  - Arrow keys move through lines, into a tab, across its rows and out again, and the cursor is never hidden behind the header.
  - Inserting a chord before others leaves the others above their words.
  - Dragging a tab's edge narrower and wider, the width buttons, and one long line that scrolls with the cursor.
  - Clicking the fretboard adds a note; with stacking on, it adds to the same column.
  - A tab wider than an upright Google Docs page says so, and stops saying so when it is narrowed.
  - Undo steps back through typing, tab edits and deleted lines.
- **Verification:** The scenarios pass in Chrome against the built file.

### U6. Selecting and copying

- **Goal:** Any part of the song can be copied, cut and pasted, in the song and into Google Docs.
- **Requirements:** R4, R22, R23, R24, R31, R33
- **Dependencies:** U5
- **Files:** `src/app/selection.ts`, `src/app/clipboard.ts`, `tests/browser/selection.spec.ts`, `tests/browser/copy.spec.ts`
- **Test scenarios:**
  - Covers AE10. Select-all from a title, a text line and inside a tab selects every line.
  - Covers AE9. A line set to text by hand is still text after copy and paste.
  - A box over chords and words pastes both, chords above words, and never cuts a chord in half.
  - Dragging inside a tab and letting go between two notes selects only up to the note before.
  - Copying only the chords from a selection with chords, words and a tab.
  - Pasting the whole song into another editable page keeps headings, fixed-width lines and alignment.
  - Text copied from another program pastes as lines of the right type.
- **Verification:** The scenarios pass in Chrome. Pasting into a real Google Doc is checked by hand.

### U7. Header, menus and shortcuts

- **Goal:** All controls sit in the redesigned three-row header.
- **Requirements:** R41 to R45, R17, R20, R21
- **Dependencies:** U6
- **Files:** `src/app/header.ts`, `src/app/menus.ts`, `src/app/help.ts`, `src/app/icons.ts`, `index.html`, `src/app/styles.css`, `tests/browser/header.spec.ts`
- **Test scenarios:**
  - The header is the same height for a title, text, chords, a tab and a selection.
  - Using any header button leaves the cursor where it was, and typing goes on there.
  - The part menu works with the mouse and with arrow keys, Enter and Escape.
  - Buttons that do not apply are dimmed and do nothing.
  - Pointing at a button that shows only a sign gives its name.
  - The name, the blue pick with the white N, and the tab icon are there.
  - Everything fits without scrolling at 1000 and 1440 pixels wide, and text contrast is at least 4.5 to 1.
- **Verification:** The scenarios pass, and screenshots match the rough version's layout.

### U8. Auto-save, save and load

- **Goal:** Work is never lost by closing, and sessions can be saved and loaded.
- **Requirements:** R26 to R30, R36, R43, R46, R47
- **Dependencies:** U7
- **Files:** `src/app/autosave.ts`, `src/app/files.ts`, `tests/browser/autosave.spec.ts`, `tests/browser/files.spec.ts`
- **Test scenarios:**
  - Covers AE15. A half-typed line is there after closing the tab, and after closing Chrome.
  - Covers AE16. Words added in two open tabs are both kept.
  - Covers AE11. Typing goes on at the cursor after saving with the button.
  - Covers F2. Save under a name, change, save again to the same file without a question, load it back.
  - Covers AE12. Loading over unsaved changes asks; cancel keeps the song, save first saves it, replace does not.
  - Covers AE13. Loading an unrelated file names it and keeps the song.
  - A failed write is reported and the song is still marked as not in the file.
  - After closing and reopening the editor, Ctrl or Cmd S writes to the same file without asking for a name.
  - After a second tab loads another song, saving in the first tab does not write into the file it had before.
  - An auto-save that cannot be read is kept aside and reported, and a stored version 1 auto-save opens.
  - Without save dialogs, saving downloads the file and loading uses the file picker. The song is not marked as saved, because the page cannot see whether the download finished.
  - When storage is refused, the header says auto-save is not working.
- **Verification:** The scenarios pass in Chrome. The real save and load dialogs are checked by hand.

### U9. Install, release and guide

- **Goal:** One step installs or updates the editor on Linux and macOS.
- **Requirements:** R34, R35, R37, R39
- **Dependencies:** U8
- **Files:** `install.sh`, `README.md`, `.github/workflows/release.yml`, `.github/workflows/ci.yml`, `tests/install.sh`
- **Approach:** KTD8. CI runs the install check on both systems.
- **Execution note:** Prefer a real install into a temporary home folder over unit tests.
- **Test scenarios:**
  - Installing into an empty home folder puts the page and the launcher in place, and the launcher points at the page.
  - Installing again replaces the page and leaves one launcher.
  - Without Chrome, the script says so and how to go on.
  - A failed download leaves an existing installation untouched.
  - A home folder with a space in its path works.
- **Verification:** The check passes on Linux locally and on both systems in CI.

### U10. Put it on GitHub

- **Goal:** The public repository exists, checks every change, and offers the first release.
- **Requirements:** R37, R38, R39
- **Dependencies:** U9, and the owner's GitHub sign-in
- **Files:** none
- **Approach:** Create `TubeScreamer/nguitar-notes-editor`, push `main` with this plan, open the pull request, require both checks on `main`. Tag the first version after the owner merges.
- **Test expectation:** none -- repository settings. Checked by seeing both checks pass and the rule listed on `main`.
- **Verification:** The pull request shows passing checks on Ubuntu and macOS, and every commit carries the no-reply address.

---

## Verification Contract

| Gate | Command | Proves |
|---|---|---|
| Types | `npm run check` | The modules fit together |
| Build | `npm run build` | One self-contained page is produced |
| Logic tests | `npm run test:logic` | U2, U3, U4 |
| Browser tests | `npm run test:browser` | U1, U5, U6, U7, U8 in Chrome from the disk |
| Install check | `npm run test:install` | U9 |
| All of it | `npm test` | Everything above, in this order |

Checked by hand, because no test can: pasting into a real Google Doc, Chrome's own save and load dialogs, and the launcher icon on a real Mac.

---

## Definition of Done

- Every gate passes locally on Linux, and on Ubuntu and macOS in CI.
- Every requirement that a test can check has one (R40).
- A session file saved by the rough version opens in the built editor.
- The owner can install it with the step in `README.md` and sees the redesigned header and the logo.
- No code from abandoned attempts is left, and nothing in the repository carries the owner's work address.
- The items checked by hand are listed in the pull request with their result or as still open.
