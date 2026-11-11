# Kani

A personal desktop browser for Windows. Chromium inside (Electron 45), every part of the interface its own.
"Kani" is a working name.

![Kani showing a Wikipedia page](docs/screenshot.png)

## What it does

- One strip at the top: tabs make room for each other, and the active tab is the address field.
- One bar for going anywhere (Ctrl+L, Ctrl+T).
- Step back to see every open page at once (Ctrl+Space).
- Tiling: Shift+click a tab to put it beside the current one.
- Two-tone looks, ten pairs to pick from (Ctrl+,).
- Bookmarks (Ctrl+B), imported once from Vivaldi. Cookies and passwords are never imported.
- Proton Pass (Ctrl+Shift+X), loaded as a normal extension. You sign in yourself.

## Run it

    npm install
    npm start

## Build the app

    npm run app

Makes `dist/Kani-win32-x64/Kani.exe` with its own name, icon and app ID, and adds one Start Menu shortcut.
`node tools/build-app.js --unlink` removes the shortcut. Nothing else in Windows is touched: no default
browser change, no file associations, no registry edits.

## Security

Every page runs sandboxed with context isolation. Permissions are denied unless allowed. The packaged app
encrypts cookies with the Windows key store and cannot be turned into a bare Node process.
Known gaps: no Safe Browsing, and Chromium updates arrive only when Electron is bumped by hand.

More detail in [NOTES.md](NOTES.md).
