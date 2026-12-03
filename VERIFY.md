# Verify kani-browser
Start:   npm exec -- electron . ; ready when the home page shows (see NOTES.md for --shot=<png> off-screen checks)
Look:    home page; Look > Material > Wild for the scenes; never pop windows on Sean's main screen
Quick:   node -e "new Function(require('fs').readFileSync('ui/wild.js','utf8'))" (syntax) then one --shot run

## Wild scenes (ui/wild.js)
- python tools/wild-shot.py <scene...> --t 8 20 40 : headless frames + numbers into shots/wild/ (+ sheet.png)
- Numbers: black% >97 = blank frame, blown% >2, lit% <3 empty / >45 mush, calm >1.6 = busy behind headline
- Reference: the garden (Sean's favourite) until refs/ has pictures; fresh-eyes reviewer per verify skill 1b

## Shields (harden.js, tab-preload.js farble)
- npx electron tools/shields-test.js : no window, about 5 s, prints PASS/FAIL (noise, https upgrades, hardware). The real
  app: a --hidden --do=bench run with --open=http://example.com/?utm_source=x and a --jsfile probe; "page" must be https
  with the parameter gone. Cookies for other companies: tools/shields-test.js has the rule; live, two probe runs on
  one --profile (fetch httpbin.org/response-headers?Set-Cookie=... with SameSite=None and Max-Age, then /cookies):
  with --level=0 the cookie is set and sent, without it neither.
- Claude and shadow roots: --do=shadow --hidden=1 (tools/shadow-test.html) prints what read, the screen and controls
  find inside open roots, and that a click and typing in them reached the page.

## Tabs load, start-up time
- A new tab really loads (12-03): `npx electron . --shot=<png> --hidden=1 --do=tabload [--via=bar|link|bg|lazy|sleep]
  [--to=<url>] [--material=clear]` prints TABLOAD lines 0.3, 1.5, 4 and 8 s after the tab is asked for; `"ok":true` by
  the last one means its page arrived, is shown at full size, has words and has drawn, and no cover or home is left
  over it. `--via=lazy` needs `--lazy=1` and no `--open` (tabs from last time that load when first looked at).
- Start-up: a `--do=bench` run prints BENCH marks in ms since the process began (main-start, app-ready, data-loaded,
  window-made, ui-ready, ready-to-show, ui-paint). An empty Electron window on this PC is ready-to-show at ~290 ms
  (the graphics process takes ~230 ms to start, nothing in Kani can shorten that); Kani was 405, is ~350 (12-03).

## Breakages (trigger -> check, date)
- many tabs made at once (start-up) -> one state to the UI, not one per tab (main.js holdPush): until the last one
  said which tab you are on the UI took each for "no tab", built home and the bar and put them away again, 56 ms
  later to the first picture and a flash of home (12-03)
- a site with a service worker (X, YouTube) -> its page's requests reach shield.js with no tab at all (no webContents,
  no webContentsId, only a referrer), the page's own address included; anything that asks "which page is this for"
  must fall back on the referrer (shield.js topOf), or the site's own calls are judged as a stranger's and stopped.
  tools/shields-test.js has both rules (12-03)
- a second webRequest.onBeforeRequest on one session -> it replaces the first without a word (shield.js's replaced
  main.js's, so URL tracker stripping never ran until Dec 1); what must see a page address first goes through shield.first (Dec 1)
- fingerprint noise -> an empty iframe gets no preload from Electron (its clean functions gave the real fingerprint), and
  noise put on twice undoes itself (farble's mark); both are lines in tools/shields-test.js (Dec 1)
- a request held in webRequest.onBeforeRequest while an extension joins the session (Proton Pass, 0.8 s after start)
  -> Chromium gives the pages new loaders and the held request never arrives, answered or not, no error either. Only
  showed on a new profile (the lists download while the page's script is held; example.com has one now). Nothing may be
  held when an extension loads: pass.js waits on shield.settle(). Check: a --hidden --do=probe run on a --profile name
  never used before must print PROBE (it printed nothing before Dec 1). Holding also ends by itself after HOLD_MS (Dec 1)
- tint sorting a fixed part -> a drawer or modal with no role must come out data-kg="O..." (solid in Clear), a fixed bar
  under 140px "p...", an app in one fixed box "c..." (still glass); a part kept with display: none has no size when first
  sorted, so open it by its class and look again (sitelook.js above(), rise()) (Dec 1)
- Gradient in Clear -> picture it with See-through at 100% over a strongly coloured desktop: the strip has no wash there,
  only the drift, so a stop far from the ground's hue or a thin top edge shows as the wrong colour (ui.js washStops) (Dec 1)
- frosting anything in Clear -> backdrop-filter does nothing in a see-through (acrylic) window, what is behind stays sharp
  (tried in a bare window, Nov 30); blur the thing behind itself (the page pictures under a sheet) or make the surface dense (Nov 30)
- a pop-up window of Windows' glass -> made with transparent: false and backgroundColor #00000000; with transparent: true
  acrylic keeps square corners and no shadow, and glass shows past the rounded box (menu.js make) (Nov 30)
- menu wider than its rows -> the box is measured with max-height off: in a window still as short as the last menu it grew a
  scroll bar and the 8px were counted (menu-ui.js draw); in Clear the spare strip is bare glass (Nov 30)
- tint judging a part by its computed colours -> not in the batch that sorts it: the ground read there is still the site's own
  (YouTube's ytd-app kept data-kl and every word under it took the wrong ink); probe: no [data-kl] on a settled page (Nov 30)
- a new setting the UI sets -> its key must be in DEFAULTS in main.js: settings:set drops any key that is not, without a word
  (tabPos, shields and restoreSession were missing, so the tab bar never moved off the top until Nov 30) (Nov 30)
- anything laid over a page (Compact's strip) -> pages are native views above the UI: it shows only over the cover (coverOn),
  and whatever turns it on must turn it off by keyboard too, or the page stays a frozen picture (Nov 30)
- tools/wild-shot.html capture -> a WebGL frame must be copied to 2D before the screenshot, else all-black (Nov 21)
- a button that sends to main and seems dead -> its channel is missing from preload.js SEND (claude:halt was, so every
  Stop in Tasks did nothing until Nov 30); grep the channel in preload.js before blaming the handler (Nov 30)
- home laid out by class toggles -> the real bar sits over .gs-slot by measured position; a layout change that moves the
  slot without resizing it needs align() again (home-bento.js settle), else the bar floats off the slot (Nov 30)
- new panel talking to main -> its channels must be in preload.js SEND/INVOKE, else the panel opens empty with "Error: blocked" (Nov 23)
- new panel rows using class "row" -> global .row is 44px high and nowrap; reset both or lines overlap (Nov 23)
- tint marking parts of a page -> never inside a contenteditable: text editors redraw any part they did not change,
  the tint marks the redraw, forever (The Grid's journal: ~1,000 lines a second, a new task lost its caret) (Nov 25)
