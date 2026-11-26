# Kani

A personal desktop browser for Windows, made for one person. Chromium inside (Electron 45), every part of the
interface its own. "Kani" is a working name.

![GitHub in Kani, tinted Navy and orange, with the Look panel docked on the right](docs/tint-github.webp)

## Looks

- A look is two to five colours: ten pairs to start from, Roll for new ones (pick 2 to 5 tones), or change any
  colour yourself by light, colour, hue or hex. Hue and strength sliders, Swap, Reset.
- **Tint** gives websites the look's colours. Each part of a page (ground, cards, bars, lines, menus, words by
  strength, accents) is sorted once and coloured by one style sheet, so switching looks repaints a page in one frame
  and a site that resets its own colours can't undo it. A tinted page starts tinted in its first frame, so it shows
  as fast as an untinted one, with no white flash.
- Per site: Off, Tint or Reader. Rest on one in the menu to preview it, click to keep it.
- **Materials** change the whole window:
  - **Clear** is a pane of Windows' blurred glass, with a Clarity slider. Pages lose their own ground, and bars
    pinned at the top of a page take the colour of the glass behind them.
  - **Glass** and **Planet**.
  - **Wild** puts a moving scene behind home: night garden, deep sea, coral reef, night desert or northern lights,
    or always changing.

![Hacker News in Butter and wine](docs/tint-hackernews.webp)

## Tabs, tiles and windows

- One strip at the top. The tab you're on is also the address field, and one bar goes anywhere (Ctrl+L, Ctrl+T).
- Tiling: drop a tab on a page's edge to split it, or on its middle to replace it. Drag the gap to resize.
- Step back to see every open page at once (Ctrl+Space). Unused tabs sleep, keep their picture, and wake on click.
- More than one window (Ctrl+N). A tab dragged out of the window becomes its own window.
- **Phone view** (Ctrl+Shift+M) opens the page as a phone beside itself. With **Sync** on, a tap or drag on either
  side plays on the other at the same spot.
- App windows: any site as its own app, with its own taskbar icon.

## Mail, panels and Claude

- **Mail:** accounts side by side, each with a nickname and a colour. Compose with formatting, Cc/Bcc and
  attachments. Star, unread and snooze. Passwords are encrypted by Windows.
- Bookmarks, History, Downloads, Mail, Look and Claude are **panels**: dock them left or right, float them, or let
  them fill the page.
- **Claude** (Ctrl+E) is a panel beside the page that talks through T3 Code. Claude can see, point at, open and
  scroll tabs through a door that only this PC can reach.
- Also: ad and tracker blocking, Proton Pass, autofill for addresses and cards (cards after Windows Hello),
  Translate, picture in picture, and sounds made in code.

## Security

- Every page runs sandboxed with context isolation, and no page has Node. Webviews are blocked.
- Sites get no camera, microphone, location or notifications unless you allow them for that site, and only secure
  pages may ask.
- Kani's own interface only takes messages from itself. Web pages reach Kani through a few checked channels, and a
  box raised by an embedded frame names that frame, so an ad can't ask for a password in the page's name.
- Claude's door listens on 127.0.0.1 only, needs a random key, and refuses anything sent from a web page.
- The built app is locked with Electron fuses: no ELECTRON_RUN_AS_NODE, NODE_OPTIONS or --inspect, code only from
  app.asar, and cookies encrypted with Windows' key store. The package carries only the app.
- Cookies and passwords are never imported from other browsers, only bookmarks.
- **Known gaps:** there's no Safe Browsing (Electron has none), and Chromium security fixes arrive only when
  Electron is updated here.

## Run it

    npm install
    npm start

## Build the app

    npm run app

This makes `dist/Kani-win32-x64/Kani.exe` with its own name, icon and app ID, and adds one Start Menu shortcut.
`node tools/build-app.js --out=<folder>` builds somewhere else while Kani stays open, and `--unlink` removes the
shortcut. Nothing else in Windows is touched.

`tools/default-browser-on.ps1` lets Windows offer Kani as a browser under Default apps, where you pick it yourself.
`tools/default-browser-off.ps1` undoes it.

## Checking it without a window

Sean games on this PC, so tests never show a window or make a sound:

- `npx electron . --shot=out.png --hidden=1 [--do=lookpair --tint=1 --open=<url>]` draws Kani and its pages off
  screen. Then `python tools/split-shot.py out.png` lays the pages over the window.
- `npx electron tools/tint-shot.js --url=<url>` pictures Tint on a site in several looks.
- `npx electron tools/tint-time.js` times page loads with Tint against without it.

More detail in [NOTES.md](NOTES.md). The plan, with what is done and what is next, is in [PLANS.md](PLANS.md).
