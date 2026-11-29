<p align="center">
  <img src="build/icon.png" width="96" height="96" alt="Kani Browser Icon" />
</p>

<h1 align="center">Kani Browser</h1>

<p align="center">
  <strong>A frosted-glass, AI-native Chromium browser built for power users and live multi-model agents.</strong><br/>
  Clear Windows acrylic glass · Live hover link previews · Multi-model AI Dashboard &amp; MCP · Bento Homebase · Interactive Markdown Reader
</p>

---

## Why Kani?

Kani is a custom Electron/Chromium desktop browser built from scratch with zero bloat, native Windows translucent materials, and first-class integration for AI agents (Claude, Gemini, and any MCP client) working alongside you in real time.

### Highlights

- **Clear & Custom Materials (`Ctrl+,`)** — Turn the entire browser (websites included) into translucent frosted glass over your desktop, or switch between **Matte**, **Glass**, **Clear**, **Planet**, and **Wild**, with a built-in OKLCH **Roll** palette generator across 2–5 tones.
- **Live Hover Link Previews** — Rest your cursor on any external link for half a second to pop a live, scrollable, muted preview card right over the page (hold `Shift` to preview same-site links too).
- **Tab Hover Thumbnail Previews & Tiling** — Hover any tab to see its live thumbnail preview; `Shift+Click` any tab to tile up to 4 pages side-by-side, with a 1-click **Untile** button in the top bar.
- **Multi-Model AI Dashboard (`Ctrl+E` / `Ctrl+Shift+E`)** — Ask about the current page, launch autonomous browser tasks in color-coded **Tab Groups** or a **Dedicated AI Window**, watch live **7 FPS** agent previews with visible cursors, and hit `Pause` / `Scroll Lock` from any app to stop every model instantly.
- **Built-in MCP Server (`kani-mcp.js`)** — Wire Claude Code, Gemini/Antigravity, or any MCP client directly into Kani (`tabs`, `open`, `read`, `look`, `controls`, `click`, `type`, `scroll`, `save_image`) with built-in off-limits site protection and human-in-the-loop approvals.
- **Bento Command Center (`Ctrl+T`)** — Frosted glass search bar, customizable Quick-Launch Logo Dock (pin any bookmark with 1 click), live **Mail** pulse, **AI & Playbooks** feed, and an interactive **Localhost** dev-server manager (auto-discovers local web projects with 1-click Start/Stop).
- **Native Interactive Markdown Reader (`kani-md://`)** — Open any local `.md` file in Kani (or drag-and-drop it onto the window) for full copy/paste, one-click Copy buttons on code/DM blocks, Markdown tables, collapsible sections, live checkboxes that save back to disk, inline **Edit (`Ctrl+S`)**, and live auto-reload.
- **Built-in Mail (`Ctrl+M`), Find & Replace (`Ctrl+F`), Ad/Tracker Shield & Spellcheck** — Everything you need in one fast, private, local-first browser with zero telemetry.

---

## Quick Start (Windows)

```bash
git clone https://github.com/prettierweb/kani-browser.git
cd kani-browser
npm install
npm start
```

### Build the Standalone Windows App (`Kani.exe`)

```bash
npm run app
```

This builds `dist/Kani-win32-x64/Kani.exe` and creates a Start Menu shortcut.

### Connect Claude Code / Antigravity / MCP

Add Kani's local MCP server to your AI client config:

```json
{
  "mcpServers": {
    "kani": {
      "command": "node",
      "args": ["/absolute/path/to/kani-browser/kani-mcp.js"]
    }
  }
}
```

### Optional Environment Variables

- `KANI_PROJECTS_DIR` — Root folder for the New Tab **Localhost** manager and **AI Hub** `.md` playbooks (defaults to the parent directory of `kani-browser`).

---

## Privacy & Security

- Sandboxed `WebContentsView` tabs with context isolation and strict UI CSP.
- Deny-by-default site permissions (camera, mic, location, notifications).
- Off-limits sites (banks, brokerages, payments, password managers) are blocked from AI agents by default.
- Zero telemetry, zero cloud sync—all bookmarks, mail passwords, and autofill identities stay encrypted locally via Windows DPAPI (`%APPDATA%\Kani`).
