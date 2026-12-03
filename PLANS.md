# Kani: what each feature needs

Sean shouldn't have to explain a feature twice. Each section lists what "done" means for that feature, so any
chat can pick one up and build the next missing piece. Tick items as they ship (`[x]`). Add a line when Sean
asks for something new. Order inside a section = build order.

## Rules every feature follows

- [ ] Works wherever it can be placed: floating (drag the top, resize from any edge), docked left/right, full
      page, and as a tab where that makes sense. Remembers where it was put and how big.
- [ ] Right-click on any item gives what you'd expect (open, copy, rename, remove, colour).
- [ ] Keyboard: arrows move, Enter opens, Esc closes, Delete removes, and a Ctrl+key to open the feature.
- [ ] Empty state says what to do in one plain line. Loading state shows the last known content, never a blank.
- [ ] Takes the look's colours (all five tones) and never hard-codes a colour.
- [ ] Motion only where it explains something (where it came from, where it went). Springs from Motion.
- [ ] Undo for anything destructive, or a two-click confirm that says what you lose.
- [ ] Shows up in the bar's `>` commands.

## Home and bookmarks

- [x] **Live cards** (first version, hover + big card; video-only and open-tab cards still to do): hovering a bookmark card plays the site muted inside the card (an off-screen view, painted
      a few times a second). Sites already open in a tab show live all the time. Video sites (YouTube, Twitch)
      play the video itself. Click goes full size with the card growing into the page.
- [x] The big first card on a shelf is live by default (it's the one you look at).
- [ ] Shelves: reorder by drag, rename, hide (done), colour per shelf.
- [x] Shelves on home (Sean 11-20): right-click home > Shelves on home ticks which folders show; hidden ones stay in Bookmarks. The row stays one line. Loop pad off home by default (right-click home > Show the loop pad).
- [ ] Today's One (Sean 11-20, said go): one thing to read, big, on home, picked from sources he chooses (What feeds you). Then tap-a-word meanings. Spark and the like/less taps he didn't like: skip.
- [ ] Drag a card onto a shelf name to move it there. Drag to reorder inside a shelf.
- [ ] Choose per shelf: big-first mosaic, even grid, or plain list.
- [ ] Your own feeds on home (RSS, subreddits, YouTube channels) next to Hacker News.
- [x] Glass Studio home (Sean 11-29, picked concept 2): search + Ask AI / Run in AI tab + model pill in the middle (the real bar laid over it, Alt+Enter asks), Localhost rail left (Start/Stop), Mail + Active AI rail right, frosted dock of pinned sites at the bottom (kani_dock_v1, + adds, right-click or × removes, Undo). No shelves or Most used outside Wild. ui/home-bento.js.
- [x] Dock upgrade (11-30): middle click and Ctrl+click on a tile open it in a tab behind (Shift+click still beside). The hover × is gone (it sat on the icon and removed tiles by accident): right-click a tile > Open in a new tab / Remove from the dock, Delete on a focused tile, and "Removed X · Undo" stays in the dock for 5 seconds. + opens a panel above the dock (Esc or a click outside shuts it): one field filters or takes an address (Enter pins it), pills for Bookmarks / History / Open tabs / Custom (address + name), one click pins, ✓ marks what is in the dock (click again takes it off, with Undo). Not built: rename a tile, drag to reorder.
- [x] Edit Home + Up next (12-01, built from source, not in Kani.exe yet): Edit beside Flow turns on a 24px dot grid, a bar at the top (+ New Fence, Dock S / M / L, Calendar, Reset layout with Undo, Done; Esc leaves) and drag frames on Clock + Search and the dock; everything lands on the grid, stays inside home, kept in kani_home_layout. Fences: named boxes of shortcuts (rename and delete while editing, + uses the dock picker, same tiles and Undo). Up next: https .ics feeds (settings calendarUrls, cal:events, 15 minutes in memory, repeats and time zones read), a card under the search block with the next three. Not built: the dock + while editing (the frame covers it), fences in the > commands, keyboard moves.

- [x] Home craft pass (12-03, built from source, not in Kani.exe yet): the + picker and Rename go to whichever side has room and stay 12px inside the window (the picker may lie over the search field: the bar steps out for it); picker rows are one line (icon, title, site); edit mode is quiet (soft 1px frames, accent only under the pointer or in the hand, a dot handle instead of a label pill); the edit bar is grouped (+ Fence · Tiles S M L, Wallpaper, Calendar · Undo, Reset · Done); Ctrl+Z / Undo takes back any layout change (40 steps, kept while Kani runs), so deleting a fence is one click; double-click a fence's corner fits it to its tiles; a fence's height is kept; the key hints under search show only with the pointer on the field or words in it. Not built: fence resize outside edit mode, the dock's + while editing.

## Look

- [x] Two, three, four and five tone looks; hue and strength sliders.
- [x] Yours (11-20): the colours of the look in use as swatches, as many as it has tones (2 to 5), under Roll; click one to change it by light, colour, hue or hex. It becomes "Your own" among the rolled, Keep saves it. Picture: --do=lookpair --tone=2 --hex=ff4f9a.
- [x] Roll redone (11-20): grounds are near-black, paper, deep colour or one bold vivid colour, never olive or khaki mud; accents at full colour; the quiet ink is the ink turned towards the ground, not a new colour.
- [x] Sliders and tinted pages (11-20): pages take the colours exactly as Kani shows them (hue shift and strength too), one repaint at a time with only the latest colours. Picture: --do=lookpair --glass=1 --tint=1 --tone=1 --hex=ff5a1f.
- [x] Wild material (Sean 11-20): a night garden of light points behind home (mushrooms, ferns, flowers, fireflies) that flows into a deep sea and back; runs only while home shows. ui/wild.js.
- [x] Wild home (Sean 11-21): scene fills the window (after Unseen Studio); the day large in the middle in Bahnschrift only (no serif pairing), sites a plain list down the left, scene picker on the right (Night garden, Deep sea, Always changing), search a short line under the day.
- [x] Wild sharper, deeper, calmer (Sean 11-21): 120k finer points at full resolution, scene spread from near to far with a slow drifting camera and soft near points, the middle kept dim behind the day and search.
- [x] Shelf names (Sean 11-21): all names always show in a column; click one and its sites open right under it, click it again to close. Never on hover: he moves fast and a list that shifted under the pointer made him click the wrong site.
- [x] Scenes alive, first pass (Sean 11-21): wind gusts roll through the garden, mushrooms breathe light, flowers open and close; jellyfish pulse and swim with trailing tentacles, kelp waves upward with light running up it, schools of fish cross; things near the pointer lean away and brighten. Same 120k points, no extra cost.
- [x] More scenes (Sean 11-21): Coral reef, Night desert, Northern lights beside the garden and sea; Always changing flows through all five. Two slots on the graphics card, so more scenes cost nothing to draw.
- [ ] Drawing styles (ASCII, dither, halftone, colour field, from The Grid's scene styles) for any scene.
- [ ] Scenes alive, if the first pass isn't enough (Sean 11-21): garden and sea feel placed and still; make them live (sway, drift, swim, pulse) and more beautiful, and add more scenes. Style references he showed: ASCII, 1-bit dither, colour field, halftone (The Grid's scene styles).
- [ ] Home second tabs (Sean 11-21): Fresh finds (a short daily list of new things from sources he picks) and Your own trail (saved, half-read pages and jotted ideas brought back).
- [ ] Wild scenes (Sean 11-20): pick one scene to keep (garden, sea, moss forest, coral reef, night desert) or Cycle, which flows from one to the next.
- [x] Clear material, first pass (Sean 11-24): the window is a pane over the desktop (Windows blurs what is behind), websites lose their ground, cards are faint panes, bars the page scrolls under are denser. Picture: --shot=x.png --screen=-1700,250 --top=1 --material=clear --open=<url> (x-screen.png is the real screen).
- [x] Clear, Clarity slider (11-24): Look > Colours, shown in Clear only; from solid colour to only the blurred desktop (setting: see, 70 by default). Not Strength, because Roll and Reset put Strength back to full.
- [x] Page scrollbars (Sean 11-24): every page gets a slim pill, no track or arrows, wider under the pointer; the look's ink on tinted pages, grey elsewhere (main.js SCROLLBAR).
- [x] Clear, bars (11-25): Kani reads the glass off the screen (a coarse map, 24 x 14 cells, re-read on focus, move and resize) and a page's pinned bars take the colours the glass has where they sit (a gradient per bar; a picture of the map held to the window drew as a white or black strip), so a bar is the same glass as the page around it. Sites that forbid data: pictures get one flat glass colour.
- [x] Tint rebuilt (Sean 11-25, "so buggy"): each part of a page is sorted once into a kind (ground, card, bar, line, menu, text by strength, accent) and one style sheet colours the kinds, so a look switch changes the whole page in one frame and a site resetting its own colours can not undo it; sites are always told dark while Tint can be on (X swapped its theme with every switch); Clear's bars drop the glass read under the last look. Picture: tools/tint-shot.js (no window shown).
- [x] First paint on the look's ground (12-01): a held page stands on the colour the tint will give it (thin in Clear
      and Planet) instead of bare glass, so the wash no longer comes on a beat after the page; and the page tells Kani
      its own address when it asks to be held (tab-preload.js, main.js page:early). Not looked at on real Clear glass yet.
- [x] No flash on load (11-25): a page Kani will tint is held out of sight (and its own ground taken away) until the tint is on, then fades in; it shows after 2.5 s whatever happens. The tab paints the new page's ground from the moment it is asked for. Picture: tools/tint-shot.js --early=1.
- [x] Clear without lag (Sean 11-25, "weird lag"): the glass is read by a page never shown (ui/glass-read.html); desktopCapturer froze the whole window 0.4 to 0.7 s on every focus, move, resize and tinted page load, now 1 to 2 ms.
- [x] Tint inside shadow roots and late frames (11-30): X's chat (x.com/i/chat) is drawn in an open shadow root, which the page's style sheet and Tint's walk never reached, so it stayed black. Each open root is now walked, watched and given the same rules (sitelook.js K.shade, adopt); a frame made after the page loaded is tinted when it loads (main.js did-frame-finish-load). Seen on a stand-in page only, not the live chat.
- [x] Colour pad (11-30, not rebuilt into Kani.exe yet): Look > Colours, above Shift hue. The look's colours are dots on a pad: Ground always, Accent from three tones, Surface from four (tied to the ground by a hairline, and it turns with the ground). Across is hue, up is how much colour; the lightness never moves, and the ink is pushed away if a new ground would cost it 7:1. Every frame of a drag changes Kani, menus and tinted pages; saved when let go, as "Your own". Click the bare pad to send the last-held dot there, arrows nudge (Shift x5), double-click a dot for its light and hex. Roll sits beside it. ui.js colourPad. Not built: an ink dot, a lightness axis, 5-tone soft ink.
- [x] Gradient (11-30): Look > Colours, under Clarity, 0 to 100 (setting: gradient, 0 by default). The window's ground drifts through three colours of its own lightness (towards the accent, towards the surface, its own hue deepened), so the ink reads the same everywhere; in Clear the drift is a denser wash. Matte shows it in the frame only (pages and home keep their own ground). Picture: --gradient=70.
- [x] Menus as glass in Clear (11-30): Kani's menus (tab, page, workspaces, bookmarks) are their own window of Windows' blurred glass with round corners and a shadow, the look a wash over it just dense enough for 7.5:1 on the worst backdrop (a look that can not reach that stays solid). A floating sheet blurs the page pictures behind it; the small corner sheets (shield, downloads, applications) are denser instead. Picture: --do=ws --wsmenu=1 --material=clear --screen=-1700,250 --top=1 (the -screen.png has the glass).
- [x] Look and Settings apart, no boxes (12-03, built from source, not in Kani.exe yet, unseen on real Clear glass): the
      title is the two halves, Look | Settings, one at a time. Look: Surface (Matte, Clear, More for Glass / Planet /
      Wild), the pad, then Roll · Any 2 3 4 · Swap · Reset, the look's colours by name (click one for light, colour,
      hue, hex; it is also the pad's legend, the second list beside the pad is gone), and Adjust (closed until asked,
      kept in `kani_look_adjust`): Hue, Strength, Clarity in Clear, Gradient, Accent, Websites. Looks beside it when
      wide, under it when docked. Settings: General, Shields, Tabs, Keys, About in a row that stays put, one group
      in view, each setting a row with hairlines. Roll bends hue with light (roll.js `bend`: lit reds to coral, blues
      to cyan, greens to mint or amber; the surface leans with its step). Picture: --do=lookpair [--dock=right]
      --uijsfile with `.lktabs [data-k="settings"]` and `.cats [data-k="keys"]` clicked.
- [ ] Reddit in a light look (seen 11-25, tools/tint-shot.js): the pinned "Community highlights" card is a black block with dark words.
- [ ] App icon, again (asked 11-25): Sean does not like the current one, it reads too close to T3 and not like a nice browser app. Mock-ups first, shown in chat (Opus high), then pick.
- [ ] Clear, next (11-24): chrome and panels as one sheet (tabs, bar, menus); light looks checked; home page; pinned sheets drawn with gradients (X logged out) still let words cross.
- [ ] Glass and Planet redone with care (Sean 11-20: "really roughly done, it breaks my heart"): next burst, start from a named gold-standard reference.
- [x] Roll makes the number of tones you pick (Any, 2, 3, 4, 5); picking a number rolls one at once.
- [ ] New materials beside Glass (Sean 11-12, wants whole-app feel changes like Liquid Glass): Paper, Print (two inks a hair off), E-ink (dots, flash on page change), Metal (light follows pointer). Waiting on his pick. He liked: links grow into pages, site-coloured tabs, follow the sun. Not: paper stack back, deck, develop.
- [ ] Home empty space (Sean 11-12): playing now under Loop, today by the hour along the bottom, halfway-read pages on the right. Waiting on his pick.
- [ ] Mockups A (colour wheel), B (palette from a picture), C (saved looks): waiting on Sean's pick.
- [ ] Save the current tuned look under a name; saved looks first in the list.
- [ ] Per-site look (Tint, Reader) also offers "use this site's own colours for Kani".
- [ ] Font choice (Bahnschrift stays default) and UI size.

## Tiling

- [x] Lanes like T3: drop on an edge to split, middle to replace. Layout picks itself (no setting).
- [x] Ctrl+T or + while in tiles: what you open joins them as a tile beside the one you are on (Ctrl+Enter: own tab).
- [x] Drag a tab and hold it over a tiled set's tab in the strip: the set opens, then take the tab down into it.
- [x] Emoji picker on Ctrl+.: search by name, groups along the bottom, frequently used first; typed where your cursor is (page or Kani field).
- [x] Drag the gap between tiles to resize them; double-click the gap to make them equal again.
- [ ] Save a tiled set under a name and reopen it later (a workspace).
- [ ] Maximise one tile for a moment (and back) without untiling.

## Mail

- [x] Accounts with nicknames, colour per account, compose with formatting/Cc/Bcc/attachments.
- [x] To/Cc/Bcc offer people as you type (senders of loaded mail and people written to, most written to first;
      arrows, Enter or Tab takes one; each person is a piece you can take off). Kept in `mail-contacts.json`.
- [x] List rows: sender and time, subject and the address it came to, a line of first words, paperclip; unread
      set heavier. Times today, weekday this week, date before that.
- [x] Star and unread (row menu, buttons, S and U), kept at the provider. Compose: Link turns into Unlink in a link.
- [x] First version, unseen on real Gmail: categories as tabs, Inbox menu (Starred, Sent, Drafts, All mail, Spam, Trash,
      his labels), labels on rows, Move to and Label with Undo. Categories can only be read: Gmail gives IMAP no way
      to move a message between tabs (that needs the Gmail API and a Google sign-in).
- [x] Side column (Sean, 11-11): accounts, Inbox with all five Gmail tabs, Starred, Sent, Drafts, All mail, Spam,
      Trash, then each account's labels. Refresh asks only for what changed and the last list shows at once.
- [ ] Gmail categories (Primary, Promotions, Social, Updates, Forums) as tabs above the list, and labels both
      ways: "Move to / Label" on a message changes Gmail, a refresh brings Gmail's changes back. Other providers:
      plain folders.
- [x] Opening: header and first words at once, Try again after 6 s, the last 30 opened kept, the message under
      the pointer and the next one fetched ahead, one kept connection per account instead of a new sign-in per
      click (that sign-in was the wait; parsing big marketing mail takes 0.1 s). Unseen on real mail.
- [ ] Drafts save themselves into the IMAP Drafts folder; a Sent view.
- [ ] Conversations grouped: two mock-ups first (all open like a chat / older collapsed), Sean picks.
- [ ] Drag a file out of a message (like Downloads).
- [ ] Settings page per account: nickname, colour, signature, display name on sent mail, which account sends by
      default, notifications on/off, how far back to fetch.
- [ ] Folders: Inbox, Sent, Archive, Trash, Starred, Gmail labels. Archive and Delete on each message (with undo).
- [ ] Search across all accounts.
- [ ] Threads (replies grouped), read images on request (blocked by default, privacy), attachments open in a tab.
- [ ] Unread count on the toolbar icon; a quiet Windows notification for new mail (optional).
- [ ] Keyboard like Gmail: j/k move, e archive, r reply, c compose, / search.
- [x] Split as three columns (11-30, unseen on real mail and in real Clear): a side column of folders with pictures
      and counts (Inbox, Starred, Sent, Drafts, Snoozed, Archive, Spam, Trash), labels, then accounts and their
      send-as addresses; under 1040px it folds back into the account and folder buttons. The list wears a head
      (where you are, how much is new, Gmail's tabs). The open message is one card: subject, sender's letter, name
      and address, To, the account, the time, a toolbar of pictures with words (words drop off as it narrows), files
      as one line each. Check: `--do=mailtest` (message 3 is a
      newsletter, 2 plain words), docked: `--uijs="movePanel('mail','right')"`.
- [x] A message is always readable (11-30): the look's ground and ink go over whatever the sender set (main.js
      `mailStyle`, a cascade layer plus `mailCalm` for !important written on the parts themselves). Original in the
      toolbar shows it the sender's way on white paper, kept per sender (`kani_mail_orig`).
- [x] Snooze (B, a button, or the list menu): gone until later today, tomorrow 8, the weekend or next week, then back at the top marked Back. A Snoozed row lists what is waiting. Kept on this computer only.
- [x] One layout (12-03, unseen on real mail and in real Clear): Stream and Command are gone, the three columns are
      Mail. Labels sit behind one row in the side column that opens (closed until asked for, kept in
      `kani_mail_labels_open`). The reader is never empty: the first message opens with Mail, a folder, an account or
      a search, and the next one after Archive, Delete or Snooze (opening marks it read at the provider). Rows: an
      unread dot at the left edge, Archive, Delete, Star, Read on hover; what was done shows as a line over the foot of
      the list with Undo at once, before the provider answers. Search sits over the list, above Gmail's tabs.
- [ ] Outlook and iCloud accounts.

## Tabs

- [x] App windows (11-13): Kani.exe --app=<address> --app-name=<name> --app-icon=<.ico>, its own taskbar icon (app ID com.seankani.app.<name>). The Grid and Grid dev (localhost:4200) taskbar pins now open in Kani; undo with E:/vibecoding/_ops/undo/kani-apps-2026-11-13/restore.ps1.
- [x] Dev app windows (11-23): --app-serve=<folder> starts "npm run dev" there if the address is down, shows a dark Starting page until it answers, stops that server when the window closes; --app-accent=<#hex> draws a 2px line on top. Windows show only once drawn (no white flash). Grid dev pin points straight at Kani with an amber icon (_ops/grid-dev/pin-direct.ps1; undo note inside). App windows now have a slim 32px bar painted the colour of the top of the page (or its theme-color), remembered per app; Windows draws its own buttons on it.
- [x] Middle click and the x keep tab widths while the pointer stays on the strip; a bounced second middle click is ignored.

- [x] Reorder by drag, open behind, Ctrl+Tab switcher, titles kept.
- [x] Sleep tabs not used for a while (keep their picture), wake on click. Setting for how long (Look > Tabs sleep after, 30 min default). Back and Forward kept; pages with unsaved typing, sound or loading never sleep.
- [x] Tab colours (Sean 11-26): each tab a soft wash of its site's colour; right-click > Colour: 24 swatches (resting on one shows it), the site's own, or none. Kept across restarts.
- [x] Tab bar on any edge (11-30): Look > Settings > Tab bar, or > Tabs: Top / Bottom / Left / Right. Down a side the tabs are a list, and dragging one moves it up and down. Picture: --tabpos=left.
- [x] Workspaces (11-30): named sets of tabs in one window. The one you are in sits at the start of the strip (dot and name); click it to switch, add, rename, recolour or delete (a deleted one's tabs go to Main, nothing closes). Ctrl+Alt+1..9, the wheel over it, > Workspace: name, > New workspace; right-click a tab > Move to workspace. Kept in state.json (settings.workspaces, each window's ws, each tab's ws). Up to nine. Test: --do=ws (--wsmenu=1 pictures the menu).
- [x] Containers and per-workspace proxy (12-01): the workspace menu's "Container: Isolated / Shared" gives a workspace cookies, storage and cache of its own (partition persist:kani-ws-<id>, same Shields rules); "Container proxy…" sends it through socks5/socks4/http/https host:port (checked before it is kept; a proxied workspace is always isolated, Main never touched). A small lock / arrow on the pill. A tab that changes container (moved, pinned, container toggled) is opened again there, untiled. Essentials stay shared; the Pass extension and cosmetic hiding work in the shared session only. Deleting an isolated workspace clears its container. > Container: …, > Container proxy. Test: --do=box (prints PASS/FAIL; --boxend=1 --wsmenu=1 pictures the pill and menu).
- [x] Essentials (11-30): right-click a tab > Pin to Essentials. Small tiles before the tabs (a grid of four when the strip is down a side), in sight in every workspace, kept across restarts; Ctrl+W on one only steps away from it. Up to twelve. Not yet: tiling one, dragging one to reorder.
- [x] Compact mode (11-30): Ctrl+Shift+S, Look > Settings > Tab bar, > Compact mode. The page fills the window; the strip lies over it, frosted, while the pointer is within 8 points of the strip's edge or the bar is open. With Find, and on home, the strip stands where it always does. Test: --do=edge --compact=1.
- [x] Find in a row of its own (11-30): Ctrl+F hangs Find between the strip and the page, at the right; the page moves down 40px while it is open (html.finding), so tabs keep their room and a page never covers it. Replace (the ⇄ button) changes text you can type in: fields and editors, in every frame and open shadow root (main.js replaceInPage; X's chat box is in a shadow root). Not seen on the live X chat yet. Picture: --uijs="openFind();setFindRep(true)".
- [ ] Tab groups with a name and colour (reuses the account colour picker).
- [x] Looks as strips (Sean 11-26 picked strips from orbs / squares / strips): each look a thin strip, its ground under the name flowing through its colours to the ink.
- [ ] Look panel redone, the rest (Sean 11-26: the colour menu "makes me want to cry", cards too big): two tones as a clean pair, three or more as an arc gradient; stunning in Clear.
- [ ] Vertical tab list as a panel (placeable like the others).
- [ ] Minimise a busy set of tabs into one block, restore with a click.

## Panels: Bookmarks, History, Downloads

- [x] Placeable, dockable, resizable from any edge when floating.
- [ ] History: group by day and by site, search, delete a site's history.
- [ ] Downloads: open, show in folder, retry, clear; progress on the toolbar icon.

## Applications (asked 11-23)

- [x] The log (11-23, built, real-site check still owed): Ctrl+Shift+J or the briefcase button. A row starts when you attach a file on a job site (Greenhouse, Lever, Workday, Ashby and the like), turns to Sent on the site's thanks page, and "Log this page" adds any page. States: not sent yet, sent, heard back, closed. Notes, rename, remove with "Put it back". Picture: --do=jobs.
- [ ] Job answers in autofill: work authorization, sponsorship, state, LinkedIn, portfolio, salary. Fills on ask, never submits.
- [ ] Upload box opens in the Resumes folder, newest first, when a form asks for a resume.
- [ ] Sent detection for sites with no thanks address (Workday, Ashby): read the page for its "application received" line.

## Motion across the app (the Motion library, already in)

- [x] Links grow into pages: a clicked link grows into its page (another site starts from its kept picture); Back shrinks the page into the link it came from, over the page you left. Not yet: links that open a new tab, Forward.

- [x] Opening a panel grows it from the toolbar button that opened it; closing shrinks it back there.
- [ ] A tab dropped into a tile flies from the strip to its spot; tiles slide to make room.
- [ ] Look changes: colours already fade. Picking a swatch, the swatch's colours sweep across from it.
- [ ] Home cards: hovering lifts a card a little and starts it playing (with Live cards).
- [ ] Nothing fades in on scroll, nothing pulses, nothing loops.

## Media and the web
- [x] Autofill, addresses: clicking into an empty address field offers saved ones (Kani menu, under the field) and fills the whole form; sending a form with an address asks to save it. Encrypted by Windows (fill.js).
- [x] Autofill, cards: number, name, expiry (never the security code), filled into payment frames like Stripe too, after Windows Hello (once per 5 min). Sending a card asks to save it.
- [x] Translate: a page in another language shows the Translate button (also right-click > Translate to English). Whole paragraphs go to Google with each link marked, so sentences read right and links keep their words; text the page adds later is translated as it comes; click again for the original.

- [x] Shops work (11-13, PS store cart broke): store/cart/checkout pages and payment, queue and fraud-check services are never blocked; tabs a page opens by script keep window.opener (payment pop-ups); storage-access allowed for embedded checkouts; pop-up windows open at the size asked.
- [x] Payment buttons (11-15): Electron had PaymentRequest with nothing behind it, so Google Pay said ready and did nothing on click. Kani hides it; Google Pay opens its own pay.google.com window (as in Firefox). Apple Pay is Safari-only.
- [ ] Still missing next to Vivaldi: passkeys untested; private-window pop-ups share the normal session.

- [ ] Spotify, Netflix (DRM): needs castlabs Electron (Widevine). Swap the Electron build, test sign-in.
- [x] Picture in picture: Alt+P, right-click a video, and on its own when you leave a tab playing video (back on return). Look > Video when you switch tabs.
- [ ] Ad blocking on YouTube checked again on the real screen after the scriptlet change.

- [x] Shields polish (12-01): a new profile no longer hangs on its first page (shield.js settle, VERIFY.md); the
      commonest ad boxes are closed up before a page draws (shield.js HIDE); what a page asks of another company goes
      without cookies (harden.js thirdParty: never pages, frames, sign-ins, payments, one company's own sites, this PC).
- [x] Report a bug (12-01): a quiet button in the tools, `> bug` in the bar and the About sheet's button open a new
      GitHub issue with Windows, Kani's version, the material and the page (no ? or # part) filled in.

## Waiting on Sean

- Look mockup pick (A/B/C), icon pick (ring with smile or strip face).
- Check on the real screen: drag-to-tile feel, themed menus, permission prompts, YouTube ads.

## Sounds (ui/sounds.js, made with Web Audio, no files)

- [x] Tab open/close/switch, tile and untile, panel open/close, bookmark saved/removed, mail sent, send failed,
      a note of its own for every look. Off / Quiet / Normal / Loud in Look.
- [ ] Sean hasn't heard them yet: tune by ear with him (which are too much, which are missing).
- [x] Also: a tap on anything clickable, back/forward/reload, the bar, the grid, Ctrl+Tab steps, arrow keys in
      lists, menus opening and a pick, drag lift and drop, sliders that sing, find (and no match), downloads
      start/finish/fail, a site asking permission, clearing data.
- [ ] New mail arrived, page finished loading (if wanted), typing in the bar.
- [ ] Sound sets to pick from (soft, wooden, arcade), matched to the look.

## Windows (asked 11-11, not started: main.js assumes one window)

- [x] More than one Kani window (Ctrl+N), each with its own tabs, tiles and panels.
- [x] Drag a tab off the strip and out of the window: it becomes its own window where you let go (second monitor).
      Drag it back onto another window's strip to join it.
- [ ] Pop a panel (Mail, Bookmarks, History, Downloads) out into its own small window, and drop it back to dock.
- [x] Windows and their tabs restore on restart, each on the monitor it was on.

## Panels that attach like lanes

- [x] Drag a floating panel by its top to the left/right edge to dock it, to the top for full page; a docked
      panel pulls off by its top and floats. Resize grab zone is wide and reaches outside the panel.
- [x] One panel docked on each side at once (Claude right, Look left); opening one never closes the other. Look places like the rest.
- [ ] Two panels docked on the same side stack (split) and share the height; drag the line between them.
- [ ] Dock a panel inside a tile set as a lane of its own.

## Loop pad (home, left margin)

- [x] 8 steps, five notes and a knock; click or drag to fill; Play, speed, Keep, Clear; kept loops under it; a
      kept loop can play when Kani starts.
- [ ] More to do with a kept loop: use it as a sound (new mail, download done), longer loops, other voices.

## Site look

- [x] Resting on Off / Tint / Reader in the menu shows it on the page; it stays only if you click. No reloads.
- [ ] The same preview when resting on a swatch in Look (whole browser), back to yours when you leave.
- [ ] Clear on Google (Sean 11-26): the search box's suggestion list is see-through, the AI Overview shows through it, and a row turns solid only when hovered. Likely the overlay-ground rule (2c164d5) skips boxes inside a sticky header.
- [x] Planet tints every website by default so the world shows behind all of them; Look > Websites switches it (Follow material, As made, Tint). Sean, Nov 13.
- [x] Tint quality: fades no longer show as white bars, icons take the text colour, invisible borders stay invisible (seen on Wikipedia).

## Launch

- [ ] A one to two second intro when Kani opens: the rocket blasts off, circles the planet in 3D, then the window opens. Must never slow the start (Sean, Nov 11, "food for thought"). The rocket and planet are drawn on seankani.com/browser.

## Calendar (asked 11-11, not started)

- [ ] His iOS calendar in Kani, both ways, like The Grid has it. The Grid does it on the phone through EventKit;
      Windows has no such thing, so Kani talks to iCloud itself over CalDAV (caldav.icloud.com) with an
      app-specific password, the same kind Mail's iCloud sign-in uses. Events made in Kani show on the phone and
      the other way round on refresh.
- [ ] A calendar panel (day, week, month), make/move/delete an event with undo, pick which calendar.
- [ ] Mail hands over: an invite or a date in a message becomes an event in one click.

## Claude in Kani (asked 11-12, planning)

The idea: Claude can see the page Sean is on, point at the right thing, and do it for him when he says so.

- [x] Step 1, Kani lets Claude look (claude.js, kani-mcp.js). Kani opens a local door (127.0.0.1 only, with a key in userData) that the
      Claude chats already in T3 can use as tools: `look` (a picture of the tab), `read` (its address and text),
      `tabs`. "Look at my browser" in any chat then works, on his own subscription, no API key in Kani.
- [x] Step 2, Claude points. `point` draws a ring in --acct around a button or menu item on the page with a short
      label ("1. Billing", "2. Change plan"); Esc or any click clears it. For when it should show, not do.
- [x] Claude panel text bigger and smaller: Ctrl + / - / 0 and Ctrl with the wheel while the keyboard or pointer is in the panel; kept in settings (claudeZoom).
- [x] Step 3, a Claude panel (Ctrl+E; chat.js) beside the page, like Mail's panel: ask about this page without leaving it.
      Runs Claude Code underneath, so it is the same Claude as the chats.
- [x] Step 3b, the panel talks through T3 (t3.js): pick a T3 project and one of its chats, or start one; it is the
      same chat in T3. Account, model, effort and how full the page chat is sit under the field.
- [x] Step 3c, the panel looks like T3: one button for where to talk (This page, or a project and its chats, as
      T3's sidebar lists them, with a chat count) and one under the field for account, model and effort, opening
      T3's three columns. Under them, what each account has left in words ("41% left this week", "Fable: none
      left until Fri 6 PM"). Picture them with `--do=chat --pop=place|model [--out=1]`.
- [x] Step 4a, Claude drives (11-16): `open` (address or search, here or a new tab), `switch`, `scroll` (screens, top,
      bottom) in kani-mcp.js; each answers with the new address and the page's text (after a scroll, what is on screen).
- [x] Your browser strip in the Claude panel (11-16): what Claude did in the tabs lately (Opened, Scrolled 59% down,
      Read…), the line it is doing now in the accent, click one to go to that tab; On/Off stops open, switch and scroll.
- [x] Step 4b (11-26, Sean liked Ivan Leo's "Gemini drives my logged-in Chrome" post): `controls` numbers what can be pressed or
      filled, `click`, `type` (a choice picks by words), `back` (hands.js). A cursor with "Claude" glides there first;
      Claude's tabs (open newTab) sit together with a dotted accent line; a tab they open is Claude's too. Asks in a bar
      on the page (Allow / Stop, only his own clicks count) before send/post/buy/delete words or a form's submit, Enter
      that sends a form, and the first use of one of his tabs. Never a password or file field; a sign-in page puts up
      "sign in here yourself". Esc on the page stops it. Check: `--do=hands --hidden=1`.
- [x] Safety (Sean, 11-26, said yes to all five): Pause or Scroll Lock from any app, or Stop on the page Claude
      works in, takes its hands off at once (asks answered no, cursor gone, panel Claude stopped; On in the panel
      puts them back). Page text reaches Claude fenced as the website's words, never orders. Banks, brokerages,
      payments, crypto, password and records sites are off limits (main.js OFF_LIMITS) until Sean presses Allow on
      the panel line. The Allow bar lists what a form sends. After 40 steps or 10 minutes since Sean last wrote or
      said yes, Claude waits for his Keep going. Asks bring Claude's tab up inside Kani; a minimised Kani blinks.
- [x] Page chats kept (Sean, 11-26: a page chat was lost when Kani closed): "This page" is the T3 project Kani chats
      (E:/vibecoding/kani-chats, locked by its .claude/settings.json: no commands, no files, no new chats), so each
      page chat is a T3 chat in T3, the chat graph and search. The panel reopens the chat it was in after a restart
      (settings.claudeWhere). The 11 older page chats stay as Claude Code transcripts under each account's
      projects/C--Users-<user>-AppData-Roaming-Kani-claude-panel.
- [x] Give Claude a task (Sean, 11-26): Ctrl+Shift+E, "Give Claude a task" in > commands and the tab strip's menu
      open the bar as "What should Claude do?"; Enter starts a Kani chats chat; Claude's own tabs come to the front as it
      opens them; a pill by the Claude button shows what it is doing now with Stop, then "Done:" and its answer.
- [x] Tasks view (Sean, 11-26: "no way for me to take a look at what you're doing"): giving a task docks the Claude panel
      beside the page on Tasks: a live picture of Claude's tab (once a second, only while shown and working; click goes
      there), its steps as they happen, Stop (= Pause), Open its tab, Whole chat, and a field that writes into the same
      T3 chat; earlier tasks under it with how each ended (settings.claudeTasks, last 12). Ctrl+E opens This page with
      Tasks beside it. Check: `--do=task --hidden=1 [--done=1] [--material=clear]`.
- [x] Pictures and tabs (Sean 11-26, collecting a shop's product photos): images lists a page's pictures (alt, size, largest version), save_image saves one (or "largest") at full size into an allowed folder (DownloadsClaude, more with Allow folder on the panel line; never overwrites); look sees Claude's own background tabs (DevTools draws them) and can save the picture; close closes Claude's own tabs only. Check: --do=pics.
- [x] Any T3 model, burst 1 (Sean 11-27): the panel's picker (Ctrl+E) and a small one at the right of Ctrl+Shift+E's hint
      line list every T3 account (KS, SK, Antigravity, Codex when on) with its own models and reasoning levels, as T3
      itself says them (main.js asks a little after start with refused starts, t3.levels/models; kept in
      t3-levels.json). Tasks remember their own pick (settings.claudeTask), the panel its own (settings.claude); the
      level goes to T3 as --option (effort, thought_level). Page chats stay on Claude (main.js holds them to it;
      Kani chats' lock is Claude Code's own); Antigravity and Codex run tasks only, told to stop if they have no kani
      tools. Tasks view shows each task's model. Check: `--do=taskbar [--pick=acct:model:effort]`, `--do=task`.
- [x] Any T3 model, burst 2: each task gets a group (key, label "Neon · first words", a colour no live group has); the model
      opens its tabs with open group: <key> (kani-mcp.js), they sit together after a label in the strip with the dotted
      line in its colour, and tabs they open join. Ctrl+Shift+E's "Tab group / Own window" (settings.claudeTaskWhere)
      gives a task a Kani window of its own (main.js taskWindow, shown without taking the keyboard). Tasks view shows the
      group. Check: --do=task --groups=1, --do=task --where=window (logs where the tab went).
- [x] A real lock for Antigravity in Kani chats (11-27): E:/vibecoding/kani-chats/.agents/hooks.json runs kani-lock.mjs
      before every tool step; only kani tools (call_mcp_tool with ServerName kani), web search/reading and files Sean
      attached get through, everything else is refused (checked with Neon in T3: run_command, read_file of
      .gemini/settings.json and a non-kani MCP tool refused). Log: kani-lock.log in Antigravity's temp folder.
      T3's own Antigravity MCP config (userdata/providers/antigravity/<id>/config/mcp_config.json, was empty) now has
      the kani entry; undo: empty that file.
- [x] Agent Mission Control (11-30): Tasks has its own field (prompt, model pick as Ctrl+Shift+E's, Run / Enter) and one
      card a task: state (Working, Paused, Waiting, Done, Stopped, Error), clock, model, latest steps, and its own Steer,
      Pause / Resume, Stop and Focus; one card open at a time adds the live picture, every step and the answer. Per task
      because the door knows whose step it is (claude.js agents: the group an ask opens with, or its tab's group): Pause
      holds that task's next browser step (170 s, then it is told to stop and wait; Resume nudges its chat), Stop turns
      its steps away, Steer rides back with its next step's answer in a <sean-says> part (kani-mcp.js), or goes into its
      chat after 20 s with no step. Waiting = an Allow bar or check-in on its page. Hub lists every task and page chat
      (Kani chats' threads) with the same controls, its last messages, and Open in full. main.js 'agent'.
      Check: `--do=task --agents=1 [--view=docs] --hidden=1`; door: scratch test in the 11-30 thread (23 checks).
      Limits: T3's CLI can not interrupt a turn, so Stop and Pause bite at the task's next browser step, not mid-thought;
      a page chat (no group) can be written to but not paused or stopped on its own; a step that names no tab of its
      own (tabs, or look/read of Sean's tab) is nobody's.
- [x] Home on a narrow stage (11-30): with the AI Dashboard docked, the search field was squeezed to "Sear" (media
      queries read the window, the dock narrows the stage). home-bento.js now sets .mid / .slim from the stage's width,
      the field keeps 180px+ and the AI buttons wrap under it, and under 980px Mail · AI folds to its edge button.
- [x] Connect any AI (12-01): Hub has a "Connect any AI (MCP)" card. It says Ready or Connected (an AI app's
      kani-mcp.js says hello with its name and process; connected while that process lives), copies the MCP JSON with
      kani-mcp.js's real place on this PC (the built app keeps a copy in the profile, since node can not run it out of
      app.asar), and names the two steps. main.js 'mcp', claude.js door(). Not pictured as Ready or Connected yet:
      shot runs have no door, so the card says Off there.
- [x] Claude reads and uses open shadow roots (12-01): read, the on-screen text, controls, click, type and point walk
      open roots and their slots (Reddit's posts, X's chat); closed ones stay shut. Check: `--do=shadow --hidden=1`.
- [ ] Neon's kani tool calls stop on an approval in T3 (pending request "Ran command"), even in auto mode and with the
      hook allowing them, so a Neon task stalls until approved in T3. Then page chats on any model.
- [x] What Kani does (the i button, 11-27) is a reference: every feature in one line with its key, grouped Tabs, Pages,
      Claude, Mail, Look, a find field (any word or key; Enter tries the first). Check: --uijs="openSheet('about')".
- [x] One Claude button, far right of the tools (11-27): glows (accent, breathing) while any model works (a page chat, a
      task, a T3 chat using his tabs); click: Ask about this page, Give a task, Tasks (n working), Your browser for Claude
      On/Off, Stop every model (while one works). The task line sits beside it. Right-click still places the panel.
- [x] Claude panel aligned (11-27): narrow, the title shares a line with the place buttons and This page / Tasks with
      New; wide, one line. Boxes (your messages, Tasks status, answers, Tell field) reach into the margin so every
      word starts on one edge; quotes (> lines) drawn; the unzoomed header follows the zoomed column.
- [ ] Step 4c: upload a file Sean picked (resume), forms inside another site's frame (Greenhouse embeds), a custom
      drop-down that is not a <select>, checked in the live window on a real job form.
- [x] One lane like T3 (11-19): a T3 chat in the panel shows thinking, commands, tool steps, edits, helpers with their result,
      and pictures (yours, ones Claude looked at, ones in answers); work between messages folds to its last 3 steps (t3.js lane).
- [ ] Step 4, Claude does it. `click`, `type`, `scroll` inside a Kani tab only (never Windows input). Each step
      asks first in a bar at the top of the tab ("Click Change plan?" Allow / Stop); "allow for this page" skips
      asking until the tab changes site. Esc stops everything.
- Safety: Claude sees a tab only when asked, and a thin --acct line on the tab shows while it looks. Never reads
  or types into password fields. The Mail tab and anything under kani-mail: stay closed to it unless Sean says.
  Nothing it sees is kept after the chat.
