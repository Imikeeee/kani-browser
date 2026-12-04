# Kani browser: how to run it

Sean's own desktop browser: an Electron shell, all UI ours. Open work is in PLANS.md, checks and past breakages in VERIFY.md.

## Run and build

- `npm start` runs from source. From the Bash tool, prefix electron with `env -u ELECTRON_RUN_AS_NODE`.
- `npm run app` makes `dist/Kani-win32-x64/Kani.exe` and one Start Menu shortcut (`node tools/build-app.js --no-link`
  builds only, `--unlink` removes the shortcut). Close Kani.exe before building.
- The built app and `npm start` share the profile in `%APPDATA%\Kani`: run one at a time. The built app encrypts
  cookies, so going back to `npm start` afterwards may sign sites out.
- `Kani.exe --quiet` shows the window without taking focus (reopening after a rebuild while Sean is in a game).

## Shot runs (pictures without touching Sean's screen)

`npm exec -- electron . --shot=<out.png> --hidden=1 [--do=<act>] [--wait=ms] [--profile=name] --enable-logging`
Temp profile, exits by itself. The acts are the `act === '...'` lines in main.js `shotRun`.

- `--hidden=1`: no window is ever shown. Use this one, Sean games on this PC. `<out>.png` is the UI, each page is
  saved beside it, `python tools/split-shot.py <out.png>` lays them together. It can not draw Clear's glass, and the
  phone of `--do=split` comes out desktop-sized.
- Clear's glass shows only on the real screen (Windows draws the blur): `--screen=-1700,250 --top=1 --material=clear`
  puts the window on the second monitor (it sits at x=-1920, y=186) and saves `<out>-screen.png` off the screen. A
  menu then opens inside the shot window, never at the pointer (`<out>-menu.png` is the menu alone, no glass).
- `--profile=name`: a run's own temp profile, so two chats do not fight over one.
- State: `--material=clear|glass|planet|wild`, `--tones=<ground>,<ink>`, `--gradient=0..100`,
  `--tabpos=top|bottom|left|right`, `--compact=1`, `--open=<url>`.
- Scripts: `--uijs=<code>` or `--uijsfile=<path>` runs in the UI at `--uiat` ms and prints what it returns;
  `--do=probe --jsfile=<path>` runs in the page. Long scripts break on the command line: use the file forms.
- `KANI_DEBUG=1` prints what the Pass extension calls.

## Things the code does not say

- Native page views sit above the HTML UI. Before any motion over a page the UI asks main for a picture of the
  pages (`freeze`), shows it, hides the real views (`ui:cover`), animates, then puts the views back.
- `pass-preload.js` exists because Proton Pass talks to `browser.*` and electron-chrome-extensions only completes
  `chrome.*`; it keeps Chromium's own `permissions` (the library wrongly says no to account.proton.me).
- Known gaps: no Safe Browsing in Electron; Chromium updates mean bumping Electron by hand.

## Rules

- Sandbox and context isolation everywhere, permissions denied by default. Web strings go in as text (the `h()`
  helper), never innerHTML.
- Cookies and passwords are never imported from another browser. Bookmarks only. Never commit profile data or bookmarks.
- Never patch source with sed; use real edits and `node tools/invariant-test.js` after.
- One typeface (Bahnschrift). UI taste: `E:/vibecoding/_ops/rules/design.md`.
