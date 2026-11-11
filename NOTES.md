# Kani browser: where things stand

Sean's own desktop browser. Electron 45 shell (Chromium inside), all UI ours. "Kani" and the app ID
`com.seankani.browser` are working names.

Run it: `npm start` in this folder.
Screenshot check (temp profile, 4 public sites, exits by itself):
`npm exec -- electron . --shot=<out.png> [--do=bar|overview|tile|look|marks|pass|signin] [--wait=ms] [--profile=name] --enable-logging`
The shot window opens off-screen, never takes focus and stays out of the taskbar. Off-screen, our UI and the
Pass popup are pictured but web pages are not painted (the pane shows the letter placeholder).
`--profile=name` gives a run its own temp profile so two chats do not fight over one.
`--do=signin` presses the Pass popup's "Sign in with Proton" (types nothing); `KANI_DEBUG=1` prints what the extension calls.

Build the real app: `npm run app` makes `dist/Kani-win32-x64/Kani.exe` (own name, icon, app ID, fuses) and one
Start Menu shortcut. `node tools/build-app.js --no-link` builds only, `--unlink` removes the shortcut.
Close Kani.exe before building. The built app and `npm start` share the profile in `%APPDATA%\Kani`, so run one
at a time; the built app encrypts cookies, so going back to `npm start` afterwards may sign sites out.

## How it is built

- `main.js`: window, tabs (each a sandboxed `WebContentsView`), shortcuts, bookmarks, history, home data, security.
- `preload.js`: the only bridge to the UI, channel allowlist.
- `pass.js`: Proton Pass (extension copied from Vivaldi's folder, code only, loaded with `electron-chrome-extensions`).
- `pass-preload.js`: Proton Pass talks to `browser.*`, the library only completes `chrome.*`. This makes `browser`
  the completed API, but keeps Chromium's own `permissions` (the library's check wrongly says no to account.proton.me).
- `ui/`: `index.html`, `ui.css`, `ui.js`, `pairs.js` (ten two-tone colour pairs). Motion 14 for springs.
- Native page views sit above HTML, so before any motion the UI asks main for a screenshot of the pages
  (`freeze`), shows those as images, hides the real views (`ui:cover`), animates, then puts the views back.

## Working, seen in screenshots

Top strip with tabs that make room, the active tab is the address field, one bar (Ctrl+L, Ctrl+T),
home page (your sites with last screenshots, Hacker News headlines), step back overview (Ctrl+Space),
tiling (Shift+click a tab), look sheet with two tones (Ctrl+,), Vivaldi bookmark import on first real run,
Proton Pass extension loads (state ready, 1.43.0).

## Not done

1. Proton Pass: popup opens and "Sign in with Proton" opens the Proton sign-in page as a tab (seen 11-10).
   Not tested, needs Sean signed in: finishing sign-in back into the extension, the vault, autofill on pages.
2. Bookmarks sheet (Ctrl+B) not yet looked at with the real imported bookmarks.
3. Motion has only been seen as end states; click through and tune it by eye.
4. Done 11-10: `tools/build-app.js` (see "Build the real app" above).
5. Done 11-10: private GitHub repo `clotheshoesandwoes/kani-browser`. Never commit profile data or bookmarks.
6. Home page: his own news feeds instead of only Hacker News, more ways to show his sites, personalisation.
7. Later: email section (Gmail, iCloud, account switching), edit-the-site, search across everything visited.

## Rules that matter here

- Security: sandbox and context isolation everywhere, deny-by-default permissions, web strings only as text
  (the `h()` helper, never innerHTML), strict CSP on the UI, navigation guards. Known gaps: no Safe Browsing
  in Electron, Chromium updates mean bumping Electron by hand.
- Cookies and passwords are never imported from Vivaldi. Bookmarks only.
- Design: two tones, one typeface (Bahnschrift), no slop vocabulary (see global CLAUDE.md). A Write hook
  blocks class names containing pill, badge, chip, ribbon, eyebrow, kicker.
- Never patch source with sed; use real edits and `node --check` after.
