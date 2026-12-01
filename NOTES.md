# Kani browser: where things stand

Sean's own desktop browser. Electron 45 shell (Chromium inside), all UI ours. "Kani" and the app ID
`com.seankani.browser` are working names.

Run it: `npm start` in this folder.
Screenshot check (temp profile, 4 public sites, exits by itself):
`npm exec -- electron . --shot=<out.png> [--do=bar|overview|tile|gutdrag|look|marks|pass|signin] [--wait=ms] [--profile=name] --enable-logging`
Add `--hidden=1` (11-25): no window is ever shown; the UI and pages are drawn off screen, `<out>.png` is the UI and
each page shown is saved beside it, `python tools/split-shot.py <out.png>` lays them together. Use this one: Sean games
on this PC. Limits: the phone of --do=split comes out desktop-sized, Clear's glass can not be drawn.
Without it the shot window opens off-screen with showInactive (out of the taskbar), and web pages are not painted
(the pane shows the letter placeholder).
`--screen=x,y` puts the shot window on the real screen at that spot and also saves `<out>-screen.png` copied off the screen
(the only picture that shows the Clear material: Windows draws the blur, not us). `--top=1` keeps it above other windows
so its pages paint; `--material=clear|glass|planet|wild` sets the material for the run.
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

## Handoff, night of 11-11 (stopped here)

Everything below is built, committed and in the running `dist` build. Feature checklists live in `PLANS.md`
(read it first, the `kani-feature` skill says so).

Shipped tonight, after 0bbd590: automatic tile layouts (Tiles setting gone); thinner sliders; four- and five-tone
looks; floating panels resize from any edge (wide grab zone) and dock by dragging to an edge, pull off again;
mail account colours (right-click an account, Colour); live home cards (big card plays, hovered card plays; main.js
`liveStart`, 2 at most, 10 fps); panels grow out of their toolbar button; sounds everywhere (ui/sounds.js, Web
Audio, Off/Quiet/Normal/Loud in Look); site look menu previews on hover without reloads (sitelook.js `clear`);
the Loop pad on home's left margin (7 instruments, 16 steps, Surprise, Keep, ?), only when the window is 1480px+.

Untested by Sean / unseen by eye: every sound (nobody has heard them), panel grow motion, drag-to-dock, mail
colours with real accounts, look hover preview on a real site.

Open questions to Sean: "no right click on colour one" (which colour thing?); Ctrl+Tab already switches on
release, does he want something else there.

Next step: several windows plus drag a tab out of the strip into its own window (second monitor). main.js
assumes one `win` everywhere; start by making tabs/order/trees per window. See PLANS.md "Windows".

Late addition: panels (Look, Bookmarks, Mail...) opened from home float over it and home stays (ui.js
`homeUnder`); closing the panel goes back to home. Real separate windows/instances are still the next job.

## Split view (11-17)

Ctrl+Shift+M (was: flip the tab into phone view, which stays in the tab menu "View as a phone") now splits the
tab: desktop page left, an independent phone page right (main.js `splitView`, `twin*`; CDP device metrics + touch).
The phone follows the left page's navigations and reloads. Check: `--do=split --open=<url>` then
`python tools/split-shot.py <out.png>` for the composite (off-screen shots do not paint the phone).
- Shot runs: --tones=aefb00,0e140f sets a custom look (ground, ink); --do=probe --jsfile=<path> reads the probe script from a file (long scripts break on the command line).
- Tint pictures without any window: `npx electron tools/tint-shot.js --url=<site> --out=<dir> [--tones=a,b;a,b] [--see=clear|planet|none] [--probe=<file.js>] [--lib=<older sitelook.js>]`, then `python tools/tint-shot.py <dir>` lays them over a stand-in desktop on one sheet. Muted. It switches looks and pictures each switch at once, at 250 ms and settled, then plays a site resetting its page colour.
- What Tint costs, no window: `npx electron tools/tint-time.js [--urls=a,b] [--hold=1]` prints per site, Tint off then on: when the page first shows (fcp), dcl, Tint's first pass in ms, and long tasks while scrolling and hovering. Muted. (11-25: X 0.27/0.32 s, Wikipedia 0.27/0.34, Reddit 0.41/0.43, YouTube 1.05/1.04; it was twice as long before the tint started in the first frame.)
- Strip and workspaces in shot runs (11-30): --tabpos=top|bottom|left|right, --compact=1 (then --uijs="stripShow()" for the strip lying over the page), --do=ws (Essentials, workspaces, prints what each step leaves in sight; --wsend=dev stays in the second one, --wsmenu=1 pictures the menu as <out>-menu.png), --do=edge --compact=1 (the pointer is said to be at the edge, then off the window; no real pointer is moved).
- Look in shot runs (11-30): --gradient=0..100 sets Look > Colours > Gradient; --uijsfile=<path> runs a script from a file in the UI at --uiat ms and prints what it returns (drags on the colour pad are played with made-up pointer events this way). In a --screen run a menu opens inside the shot window, 48,56 from its corner, never at the pointer, so <out>-screen.png has the menu's real glass in it (<out>-menu.png is the page alone, no glass).
- Kani.exe --quiet: shows the window without taking focus (reopening after a rebuild while Sean is in a game). Shot runs that need the real screen go on the second monitor: --screen=-1700,250 (it sits at x=-1920, y=186).
